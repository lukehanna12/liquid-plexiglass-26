//! Observed explicit high-entropy storage suboperator, not adaptive codec selection.
use crate::{Error, Result};
pub fn explicit_half_storage_truncation_v1(word: u16) -> Result<u16> {
    if word & 0x7c00 == 0x7c00 {
        return Err(Error("finite binary16 word required"));
    }
    Ok(word & 0xff00)
}
