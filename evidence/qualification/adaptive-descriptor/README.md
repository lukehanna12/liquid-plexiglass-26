# Native resolved descriptor handoff

On macOS 26.5.1 build 25F80, DesignLibrary UUID
4A4E8FA7-6AC3-3D6B-B377-FD39089726BA, an owned SwiftUI probe identifies
the native CAFilter writer at unslid 0x23ffbc48c. Twenty face setter
stacks identify the same writer. The writer loads already-resolved
face opacity, black, white, saturation and fill fields from its
descriptor at offsets 0x114 through 0x134. Three complete descriptor
joins in two fresh processes reproduce all nine boxed scalar values
exactly, including a transient light material update. Padding bytes
are omitted from the retained payload. These joins identify the
handoff, not the upstream adaptive selection or feedback producer.

The earlier 14 independent grayscale grid observations also produce
identical reconstructed half rows from the conditional arithmetic and
the observed scalar inputs. This is a derived matrix comparison,
not a direct native packed-binding capture for those additional cases.
No production automatic selection is inferred.

Reproduce with the retained probe and trace scripts in a target-owned
LLDB process, using the pinned adaptive-face-binding/probe.swift and
the lpo_thin_case_marker breakpoint. No desktop capture or attachment
to another application is required.
