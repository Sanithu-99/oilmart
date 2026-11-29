# Google review display

The old 2017 testimonial has been removed. Until configured, the homepage links to the real Google listing and invites customers to leave feedback. It never invents reviews or ratings.

To activate, supply `GOOGLE_PLACES_API_KEY` and `GOOGLE_PLACE_ID` through the deployment environment and redeploy. Use the exact shop Place ID. Enable Places API (New) in the owner's Google Cloud project, enable billing, restrict the key to that API, and configure quotas/budget alerts. Keep the key server-only; never prefix it with `NEXT_PUBLIC_`. Setting up billing and accepting Google terms must be done by the owner.

The server requests only `reviews`, with a four-second timeout and no content cache. Google chooses up to five reviews by relevance; the display orders that returned set by publication date and does not claim they are the latest five. It preserves original text, rating, date, author attribution/photo/link, and Google attribution. There is no positive-rating filter. Errors fall back to the listing links without breaking the catalogue.

The homepage streams this section separately so a slow reviews provider does not block catalogue rendering. Each uncached page render can incur a Place Details request. Do not enable until billing limits are acceptable. Verify the public legal pages and any additional attribution requirements for the activated Google account.

References: [Place Details](https://developers.google.com/maps/documentation/places/web-service/place-details), [Places policies](https://developers.google.com/maps/documentation/places/web-service/policies).
