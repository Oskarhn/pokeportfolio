# Mobile development

The React Native and Expo app lives in [apps/mobile-spike](../../apps/mobile-spike/README.md).
The directory kept its original name as the initial spike grew into the cross-platform development
line. See the [native status page](../CURRENT_STATE/NATIVE_MOBILE.md) for the merge and device
evidence. The [screen gallery](../SCREENSHOTS.md) shows the Android test captures.

## Set up or check a build

| Document | Use it to |
| --- | --- |
| [Build profiles](BUILD_CONFIGURATION_PROFILES.md) | Choose a local development, local release test or production build |
| [iOS build and device runbook](IOS_BUILD_AND_DEVICE_RUNBOOK.md) | Build with Xcode and work through the open Apple device checks |
| [P186 Android packaging](P186_ANDROID_PACKAGING_PERFORMANCE.md) | Reproduce the optimized Android build and check download size or scanner startup |
| [Backend compatibility](BACKEND_COMPATIBILITY.md) | Trace dependencies on earlier database versions |
| [Source reuse matrix](SOURCE_REUSE_MATRIX.md) | See which browser domain and data modules the native app shares |

## Find a feature contract

- [Identity and session storage](AUTH_IDENTITY.md) explains ownership, session lifecycle and account changes.
- [Price Check](PRICE_CHECK_CONTRACT.md) records the original read-only adapter and fixture contracts.
- [Photo ownership](PHOTO_SPIKE.md) records the original camera and library handling.
- [Decision record](DECISION_RECORD.md) and [integration plan](INTEGRATION_PLAN.md) explain what the spike set out to prove and how the adapters were to be replaced.

## Find the evidence

| Area | Records |
| --- | --- |
| First Android run | [P166 runtime review](P166_RUNTIME_AND_STITCH_REVIEW.md), [design brief](P166_STITCH_DESIGN_BRIEF.md) and [P167 hardening](P167_ANDROID_HARDENING.md) |
| Price Check and integration | [P169 catalogue and pricing](P169_NATIVE_PRICE_CHECK.md), [P173 integration](P173_INTEGRATED_NATIVE_ANDROID.md) and [initial test evidence](TEST_EVIDENCE.md) |
| Purchases, sales and valuations | [P175 financial writes](P175_NATIVE_FINANCIAL_WRITES.md) and [P177 runtime evidence and corrections](P177_DOC_CORRECTIONS.md) |
| UI and accessibility | [P178 design implementation](P178_STITCH_IMPLEMENTATION.md), [P179 device review](P179_OWNER_UI_REVIEW.md) and [P181 baseline](P181_NATIVE_BASELINE_STATUS.md) |
| Portability and scanner | [P182 portability](P182_PORTABILITY_AUDIT.md), [P184 candidate](P184_NATIVE_RELEASE_CANDIDATE.md) and [P185 release journey](P185_NATIVE_RC_CLOSURE.md) |
| Apple platform | [P187 iOS readiness](P187_IOS_READINESS.md) and [Mac runbook](IOS_BUILD_AND_DEVICE_RUNBOOK.md) |
