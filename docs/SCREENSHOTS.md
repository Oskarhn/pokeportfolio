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

## Collection gallery candidate

This capture is from the React Native app running on an Android 16 emulator with synthetic holdings.
It shows the local candidate with the collection gallery, a fixed toolbar and the list and sort
buttons. The screenshots above record earlier Android builds.

<a href="images/android-collection-candidate.webp"><img src="images/android-collection-candidate.webp" width="280" alt="Android app collection gallery with three columns of card artwork, holding prices and native navigation"></a>
