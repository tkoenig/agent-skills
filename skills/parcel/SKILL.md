---
name: parcel
description: Check deliveries in Parcel.app, match tracking links or numbers, and add shipments on request.
---

Use `fnox exec -- node` with `fetch`. Send `process.env.PARCEL_API_KEY` as the `api-key` header only to `https://api.parcel.app/external/`. Never print the key.

- **Check:** GET `deliveries/?filter_mode=active`. Summarize carrier, latest event and ETA if available. Flag stale entries by last event date.
- **Match:** GET `deliveries/?filter_mode=recent` and compare full tracking numbers as strings. For Baback links, decode the JWT payload locally and use `trackingId`.
- **Add:** Only on explicit request. Check for duplicates first. Look up the carrier in `supported_carriers.json`, then POST JSON to `add-delivery/` with `tracking_number`, `carrier_code` and `description`. Check `success` before reporting completion.

[API limits](https://parcel.app/help/api.html): 20 reads/hour, 20 adds/day. Reuse recent results.
