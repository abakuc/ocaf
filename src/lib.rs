//! Profile 1 uses a scalar ABI with no pointers, imports, clocks or mutable state.
//! Profile 2 adds one fixed input buffer and one fixed output buffer, and no imports or clocks.
#![deny(unsafe_op_in_unsafe_fn)]

pub mod graph;

/// Returns -1 for invalid input, 0 for permitted, otherwise a denial bit mask.
/// Actor codes: 1 Alice, 2 Bob, 3 Agent, 4 Service, 5 Carol. Zero means absent.
#[no_mangle]
pub extern "C" fn payment(who: u32, first: u32, next: u32, pounds: u32, bypass: u32) -> i32 {
    if !(1..=4).contains(&who)
        || !matches!(first, 1 | 2 | 5)
        || !matches!(next, 0 | 1 | 2 | 5)
        || !(5000..=150000).contains(&pounds)
        || pounds % 5000 != 0
        || bypass > 1
    {
        return -1;
    }
    let conflict = who == first || who == next || first == next;
    let missing = pounds > 50000 && next == 0;
    i32::from(conflict) | (i32::from(missing) << 1) | ((bypass as i32) << 2)
}

/// Generic conjunction for the other synthetic control examples.
#[no_mangle]
pub extern "C" fn requirements(required: u32, observed: u32) -> i32 {
    if !(1..=7).contains(&required) || observed & !required != 0 {
        return -1;
    }
    (required & !observed) as i32
}

/// Bits denote changed scope, invalid time, conflicting replay and failed check.
#[no_mangle]
pub extern "C" fn assess(bound: u32, fresh: u32, replayed: u32, passing: u32) -> i32 {
    if (bound | fresh | replayed | passing) > 1 {
        return -1;
    }
    (15 ^ (bound | (fresh << 1) | (replayed << 2) | (passing << 3))) as i32
}

const INPUT_BYTES: usize = 2 * graph::MAX_DOCUMENT;
const OUTPUT_BYTES: usize = 8 * graph::MAX_DOCUMENT;
static mut INPUT: [u8; INPUT_BYTES] = [0; INPUT_BYTES];
static mut OUTPUT: [u8; OUTPUT_BYTES] = [0; OUTPUT_BYTES];

/// Where the host writes the graph bytes followed by the current snapshot bytes.
#[no_mangle]
pub extern "C" fn graph_input() -> *mut u8 {
    core::ptr::addr_of_mut!(INPUT).cast()
}

/// Where [`graph_evaluate`] writes its report or refusal.
#[no_mangle]
pub extern "C" fn graph_output() -> *const u8 {
    core::ptr::addr_of!(OUTPUT).cast()
}

/// Evaluates profile 2. Returns the length of a JSON report, or the negated length
/// of a JSON refusal, written at [`graph_output`].
#[no_mangle]
pub extern "C" fn graph_evaluate(graph_len: u32, current_len: u32, tick: u32) -> i32 {
    let (g, c) = (graph_len as usize, current_len as usize);
    // SAFETY: the module is single threaded and these buffers are only touched here
    // and by the host between calls. Lengths are checked against the buffer first.
    let (input, output) = unsafe {
        (
            &*core::ptr::addr_of!(INPUT),
            &mut *core::ptr::addr_of_mut!(OUTPUT),
        )
    };
    let result = if g > graph::MAX_DOCUMENT || c > graph::MAX_DOCUMENT {
        Err(graph::Refusal {
            code: "too_large",
            at: String::new(),
        })
    } else {
        graph::run(&input[..g], &input[g..g + c], tick)
    };
    let (text, sign) = match result {
        Ok(report) => (report, 1),
        Err(r) => (
            format!("{{\"at\":\"{}\",\"error\":\"{}\"}}", r.at, r.code),
            -1,
        ),
    };
    if text.len() > OUTPUT_BYTES {
        return 0;
    }
    output[..text.len()].copy_from_slice(text.as_bytes());
    sign * text.len() as i32
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn complete_payment_domain() {
        for who in 1..=4 {
            for first in [1, 2, 5] {
                for next in [0, 1, 2, 5] {
                    for step in 1..=30 {
                        for bypass in 0..=1 {
                            let mut reviewers = vec![first];
                            if next != 0 {
                                reviewers.push(next);
                            }
                            reviewers.dedup();
                            let valid = bypass == 0
                                && !reviewers.contains(&who)
                                && reviewers.len() == 1 + usize::from(next != 0)
                                && (step <= 10 || reviewers.len() == 2);
                            assert_eq!(payment(who, first, next, step * 5000, bypass) == 0, valid);
                        }
                    }
                }
            }
        }
        assert_eq!(payment(1, 2, 0, 50001, 0), -1);
        assert_eq!(payment(1, 3, 0, 50000, 0), -1);
    }

    #[test]
    fn no_support_without_every_condition() {
        for mask in 0..16 {
            let result = assess(mask & 1, (mask >> 1) & 1, (mask >> 2) & 1, mask >> 3);
            assert_eq!(result == 0, mask == 15);
        }
        assert_eq!(assess(2, 1, 1, 1), -1);
    }
}
