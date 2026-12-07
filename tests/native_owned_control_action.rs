use liquid_plexiglass_26::components::controls::{owned_control_action, OwnedControlValue};
use liquid_plexiglass_26::optics::bindings::{
    resolved_animation_traversal, ResolvedAnimationTransaction, ResolvedTraversalOperation,
};

#[test]
fn independent_programmatic_action_traversal() {
    let mut rows = 0;
    let mut bindings = 0;
    let mut checkpoints = 0;
    for line in
        include_str!("../evidence/qualification/native-control-action-v1/replay.tsv").lines()
    {
        let f: Vec<_> = line.split('\t').collect();
        let event_id = f[1].parse().unwrap();
        let val = |s: &str| match f[2] {
            "slider" => OwnedControlValue::Slider(s.parse().unwrap()),
            "picker" => OwnedControlValue::Picker(s.parse().unwrap()),
            "switch" => OwnedControlValue::Switch(s == "1"),
            _ => panic!("{line}"),
        };
        let action = owned_control_action(val(f[3]), val(f[4]), event_id, true).unwrap();
        assert_eq!(action.event_id, event_id);
        assert_eq!(action.value, val(f[4]));
        rows += 1;
        if f[7] == "0" {
            assert!(action.binding_transaction.is_none());
            assert_eq!(f[5], f[6]);
            continue;
        }
        let root = action.binding_transaction.unwrap();
        assert_eq!(
            root,
            ResolvedAnimationTransaction {
                animation: None,
                disables_animations: false
            }
        );
        bindings += 1;
        let mut operations = vec![ResolvedTraversalOperation::Implicit {
            animation: Some("implicit".into()),
            value: f[6].into(),
        }];
        if f[6].parse::<u64>().unwrap() % 2 == 1 {
            operations.push(ResolvedTraversalOperation::Explicit(Some(
                "explicit".into(),
            )));
        }
        operations.extend([
            ResolvedTraversalOperation::Checkpoint,
            ResolvedTraversalOperation::Checkpoint,
        ]);
        let initial =
            resolved_animation_traversal(&[f[5].into()], root, event_id, &operations).unwrap();
        let repeat = resolved_animation_traversal(
            &initial.values,
            ResolvedAnimationTransaction {
                animation: None,
                disables_animations: false,
            },
            event_id,
            &operations,
        )
        .unwrap();
        for (v, expected) in [(initial, f[8]), (repeat, f[9])] {
            assert_eq!(v.event_id, event_id);
            assert_eq!(
                v.checkpoints,
                vec![
                    ResolvedAnimationTransaction {
                        animation: if expected == "nil" {
                            None
                        } else {
                            Some(expected.into())
                        },
                        disables_animations: false
                    };
                    2
                ],
                "{line}"
            );
            checkpoints += v.checkpoints.len();
        }
    }
    assert_eq!((rows, bindings, checkpoints), (18, 16, 64));
}
#[test]
fn unqualified_action_rejected() {
    assert!(owned_control_action(
        OwnedControlValue::Slider(0.),
        OwnedControlValue::Slider(1.),
        1,
        false
    )
    .is_err());
    assert!(owned_control_action(
        OwnedControlValue::Picker(0),
        OwnedControlValue::Picker(3),
        1,
        true
    )
    .is_err());
    assert!(owned_control_action(
        OwnedControlValue::Switch(false),
        OwnedControlValue::Slider(1.),
        1,
        true
    )
    .is_err());
}
