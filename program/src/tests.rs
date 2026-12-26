use super::*;

pub(super) const NOW: i64 = 1_800_000_000;

fn settle(data: &mut [u8], key: Pubkey, signed: bool, spread: i64) -> ProgramResult {
    let program = Pubkey::new_unique();
    let market = Pubkey::new_unique();
    let mut funds = 1;
    let mut rent = 1;
    let accounts = [
        AccountInfo::new(&key, signed, false, &mut funds, &mut [], &program, false, 0),
        AccountInfo::new(&market, false, true, &mut rent, data, &program, false, 0),
    ];
    let mut input = vec![3];
    input.extend_from_slice(&spread.to_le_bytes());
    process_instruction(&program, &accounts, &input)
}

fn funded(expiry: i64) -> [u8; SIZE] {
    let mut data = [0; SIZE];
    data[0] = 1;
    data[1] = 3;
    data[4..12].copy_from_slice(&expiry.to_le_bytes());
    data[20..28].copy_from_slice(&1i64.to_le_bytes());
    data
}

#[test]
fn requires_signed_authority() {
    let mut data = funded(NOW);
    assert!(settle(&mut data, AUTHORITY, false, 12).is_err());
    assert!(settle(&mut data, Pubkey::new_unique(), true, 12).is_err());
    assert_eq!(data, funded(NOW));
}

#[test]
fn rejects_early_expired_and_unmatched_rounds() {
    for expiry in [NOW + 1, NOW - TIMEOUT] {
        assert!(settle(&mut funded(expiry), AUTHORITY, true, 0).is_err());
    }
    for side in 0..3 {
        let mut data = funded(NOW);
        data[1] = side;
        assert!(settle(&mut data, AUTHORITY, true, 0).is_err());
    }
}

#[test]
fn caps_payoff_and_prevents_double_settlement() {
    for spread in [i64::MIN, -1, 0, 1, i64::MAX] {
        let mut data = funded(NOW);
        settle(&mut data, AUTHORITY, true, spread).unwrap();
        assert_eq!(integer(&data[28..36]), spread.clamp(-500, 500));
        assert_eq!(data[2], 1);
        let settled = data;
        assert!(settle(&mut data, AUTHORITY, true, 45).is_err());
        assert_eq!(data, settled);
    }
}
