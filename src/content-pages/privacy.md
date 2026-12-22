This site counts visits with PostHog (EU cloud, Frankfurt). Requests go through my own proxy at
e.getjump.me on Cloudflare. Cloudflare Web Analytics separately counts page views
and measures loading speed. There are no cookies, no ads, no session recordings and no tracking
across other websites. The only thing stored in your browser is the light or dark theme, if you
switch it with the button.

## What is recorded

For each page view: the page address and title, the referring site, browser, operating system,
device type, screen size, language, time zone and country. The country comes from Cloudflare.
For clicks on links that leave the page (CV, email, profiles, other sites): the link target.
The proxy drops requests from known bots.

## Unique visitors

To count unique visitors, PostHog hashes your IP address, browser user agent and the site domain
with a salt that changes every day, then discards the IP address and the user agent. The hash
cannot be reversed and does not link visits on different days. Visits to my other sites under
getjump.me on the same day may be counted as one visitor.

## Retention and contact

PostHog keeps the events for up to a year. Questions: [contact@getjump.me](mailto:contact@getjump.me).
