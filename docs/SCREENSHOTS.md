# Screenshots

These captures come from local Android development and test runs. They show synthetic accounts,
holdings and price states. The app's [native status](CURRENT_STATE/NATIVE_MOBILE.md) records what
was verified on Android and what remains to be tested on iOS.

## Collection and card detail

| Collection | Card detail |
| --- | --- |
| <a href="mobile/p178-screenshots/02-collection-unpriced.png"><img src="mobile/p178-screenshots/02-collection-unpriced.png" width="260" alt="Collection with 40 holdings, 280 cards and no available total value"></a> | <a href="mobile/p178-screenshots/03-card-detail.png"><img src="mobile/p178-screenshots/03-card-detail.png" width="260" alt="Card detail showing owned copies, no available value and actions for the holding"></a> |
| The collection still lists holdings that lack a price. | The detail shows the quantity, lot count and available actions. |

[Android design and implementation record](mobile/P178_STITCH_IMPLEMENTATION.md)

## Search and Price Check

| Search | Price Check |
| --- | --- |
| <a href="mobile/p169-evidence/03-search-results.png"><img src="mobile/p169-evidence/03-search-results.png" width="260" alt="Catalogue search with multiple Pikachu results identified by set and number"></a> | <a href="mobile/p178-screenshots/06-price-check-confirmed.png"><img src="mobile/p178-screenshots/06-price-check-confirmed.png" width="260" alt="Confirmed printing with a message that the price provider returned no price"></a> |
| Search results show set, number and language beside the card name. | Price Check keeps the selected printing visible and explains when a price is unavailable. |

The search capture uses an earlier UI. For the exercise behind it, see the
[Android Price Check record](mobile/P169_NATIVE_PRICE_CHECK.md). For large text, dark and light
appearance, and missing-value cases, see the [device review](mobile/P179_OWNER_UI_REVIEW.md).

## Collection design preview

This browser capture shows the proposed collection layout at 390 px. It uses the React Native
screen components and synthetic holdings. The design preview is separate from the Android device
captures above. It does not identify a released build.

<img src="images/collection-design-preview.webp" width="280" alt="Proposed collection layout with card artwork, a plain value summary, and rows sorted by recently added">
