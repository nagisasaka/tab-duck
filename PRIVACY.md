# Tab Duck privacy policy

Tab Duck uses data only to lower the volume of selected tabs while other tabs play sound and to restore it afterward. All processing stays in your Chrome profile. The extension makes no external network requests. It sends nothing to the developer or anyone else.

## What Tab Duck uses

- **Open tabs.** Tab Duck checks tab IDs and Chrome’s sound and mute indicators across regular windows in the same profile. It uses available page URLs to match saved sites and titles to identify tabs in the popup. It does not read your browsing history database or keep a log of visits.
- **Duck this tab.** When you select a tab, Chrome routes its live audio through a local volume control, even between fades. This includes any speech or calls playing in that tab. Tab Duck does not request your microphone, camera or screen. It never records, transcribes or saves audio.
- **Always duck this site.** Chrome asks for optional access to the site you choose. Matching uses the exact scheme, host and port. On that site, Tab Duck checks audio and video elements in the main page, including playback state and media source URLs. It adjusts compatible audio locally. To check compatibility, Tab Duck may briefly open audio or video tracks. It stops these temporary tracks immediately without reading video frames.

## What stays on your device

- **Local storage** keeps the on/off switch, three audio settings and saved site origins. It does not store page paths, titles or media URLs. Tab Duck does not sync these settings.
- **Session storage** holds the IDs of temporarily selected tabs and tabs being adjusted in site mode. Chrome clears this memory on restart.

Use **×** in **Targets** to remove a tab or site. Removing a site also releases its optional permission. **Reset** restores the three audio settings. Switching Tab Duck off restores normal volume and keeps your choices. In site mode the audio connection can remain at normal volume until you reload the page. Uninstalling clears the extension’s storage.

Tab Duck has no analytics or advertising. It does not sell or share user data. Its use of information received from Google APIs adheres to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies), including the [Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use).
