# Findings to check: cal.com

## Repository `~/.cache/wachiman-martian/repos/cal.com`, head `pr-10600`, base `efa6d464a38e60ceeeb88f40668c1c4ac4bfaf54`

### F005
`apps/web/public/static/locales/en/common.json:2019`

**missing_backup_codes tells users to generate codes in settings, but no UI does that**

The message says "Please generate them in your settings". `backupCodes` is referenced only in the setup and disable endpoints, the enable modal, next-auth-options and builder.ts. Codes are created only by /api/auth/two-factor/totp/setup, which refuses when 2FA is already enabled (setup.ts:42-44). Users who enabled 2FA before this migration have backupCodes = null. The only way to generate codes for them is to disable 2FA, and disabling requires a TOTP code or a backup code. The message therefore points at an action that cannot be done from the account the user is locked out of. Consider rewording it, or add a regenerate-codes flow.

### F033
`packages/features/auth/lib/next-auth-options.ts:121`

**Backup-code login skips the password check: any truthy totpCode plus a valid backupCode authenticates a 2FA user**

Yes. The password check at line 121 is skipped whenever `credentials.totpCode` is truthy, and nothing validates that value on the backup-code path. Before this change a TOTP bypass of the password check still needed a valid TOTP, because the TOTP branch checked it. Now `user.twoFactorEnabled && credentials.backupCode` at line 131 takes the backup-code branch first. That branch never looks at totpCode or the password, so a valid backup code on its own authenticates the user. The login UI sends the password, but a direct POST to the NextAuth credentials endpoint does not have to. Fix: skip the password check only when the second factor was actually verified. A cleaner option is to always verify the password for CAL-identity users and to validate the TOTP or backup code separately. The rate limit at line 109 is the only brake on guessing. It is keyed on email and is a no-op when Upstash is not configured (packages/lib/rateLimit.ts:48-49). A backup code is 10 hex characters, so guessing is impractical when a limiter is active. The password bypass itself needs no guessing once a code has leaked.

How it breaks:
1. Attacker POSTs credentials {email: victim, password: '', totpCode: 'x', backupCode: '<valid backup code>'} to the credentials provider. authorize() loads the user (packages/features/auth/lib/next-auth-options.ts:73).
2. Line 121 reads `user.password && !credentials.totpCode`. totpCode 'x' is truthy, so the condition is false and verifyPassword at line 125 never runs. The checks at lines 113 and 117 also need `!totpCode`, so they are skipped too.
3. Line 131 reads `user.twoFactorEnabled && credentials.backupCode`. It is true, so the code takes the backup-code branch and the TOTP branch at line 157 is never reached. That branch is the only place the totpCode value is validated.
4. Lines 139-145 decrypt the stored codes and find the supplied code with indexOf. If it matches, lines 148-156 null it out and save the list. Nothing throws, so authorize() returns the user at line 205 without the password ever being checked.
5. The only brake is checkRateLimitAndThrowError at line 109. It is keyed on user.email, and `rateLimiter()` in packages/lib/rateLimit.ts:44-49 returns `remaining: 999` when the UPSTASH env vars are missing. Self-hosted installs without Upstash therefore have no limit on guesses.

Question asked: Can a caller of the credentials provider log in as a 2FA user without knowing the password by sending any truthy totpCode together with a valid backupCode? Is the password check at line 121 skipped, and does the backup-code branch at line 131 then authenticate on its own?

### F071
`apps/web/components/settings/EnableTwoFactorModal.tsx:166`

**Closing the dialog on the backup-codes step skips onEnable, so the page shows 2FA as off and the codes are lost**

After a successful enable, handleEnable only calls setStep(DisplayBackupCodes) (line 135). The parent's onEnable, which closes the modal and calls utils.viewer.me.invalidate(), now runs only from the "Close" button (lines 266-270). The dialog can also be closed with the X button, Esc or a click outside. Dialog.tsx:188 renders DialogPrimitive.Close, and the diff adds no onEscapeKeyDown or onInteractOutside override. Those paths go through `onOpenChange={() => setEnableModalOpen(!enableModalOpen)}` (apps/web/pages/settings/security/two-factor-auth.tsx:64), which only toggles `open`. The `me` query is never invalidated, so `user.twoFactorEnabled` stays false and the switch (line 46 of that page) keeps showing 2FA as off even though the server has already enabled it. The user may not have saved the codes yet, and they are shown only on this step. Fix: guard onOpenChange on the DisplayBackupCodes step, for example by calling onEnable() and resetState() there, or by blocking dismissal on that step.

## Repository `~/.cache/wachiman-martian/repos/cal.com`, head `pr-10967`, base `a308075bc39b77ed7059b0cae9d443d669a7bf98`

### F007
`packages/app-store/googlecalendar/lib/CalendarService.ts:256`

**updateEvent has no calendar id when the reference lacks externalCalendarId**

This branch runs only when `externalCalendarId` is falsy, then looks for a destination whose `externalId` equals that falsy value. None can match, so `calendarId` is `undefined` and `events.update` fails.

References without `externalCalendarId` are produced by this change: the no-credentialId and `other_calendar` paths in `createAllCalendarEvents` pass no `externalId`. On reschedule the Google event stays at the old time.

Previously it fell back to the destination calendar's `externalId`. Use the destination matching the credential, or the first one, then `"primary"`.

### F019
`packages/app-store/larkcalendar/lib/CalendarService.ts:129`

**Lark uses the first destination's calendar id for every member**

With one `createEvent` call per destination, a second collective member on Lark still gets `destinationCalendar[0].externalId`, which belongs to the organizer or event type. The event is created in the wrong calendar or rejected, and `createAttendees` (line 165) repeats the choice. Select the destination for the current credential.

### F059
`packages/core/EventManager.ts:170`

**Video references no longer store credentialId**

The old code was `credentialId: isCalendarType ? evt.destinationCalendar?.credentialId : result.credentialId`. The new code is `isCalendarType ? result.credentialId : undefined`, so the branches were swapped and non-calendar results now get `undefined`. Video results do carry a credentialId (`packages/core/videoClient.ts:78`). New video booking references are saved without it. `handleCancelBooking.ts:491-495` only looks up the specific video credential when `bookingVideoReference.credentialId` is set. Cancellation then falls back to the type-based lookup, which can pick the wrong credential or none. Use `credentialId: result.credentialId` for both branches.

### F063
`packages/features/bookings/lib/handleNewBooking.ts:1078`

**Team members' destination calendars dropped when the base array is null**

`evt.destinationCalendar` is `null` when neither the event type nor the organizer has a destination calendar (lines 1063-1067). `evt.destinationCalendar?.push(...teamDestinationCalendars)` then does nothing, so the collective members' calendars are lost. Initialise the array from `teamDestinationCalendars` when it is null.

### F065
`packages/app-store/googlecalendar/lib/CalendarService.ts:154`

**Hangout-link patch gets an undefined calendarId when insert falls back to primary**

The `"primary"` fallback is applied only to `events.insert`. The follow-up `events.patch` at line 168 still passes `calendarId: selectedCalendar`, which is now `undefined` when no destination matches the credential.

For a Meet booking in that state, the patch fails, so the hangout link is never added to the description, and its promise is not handled. Before, `selectedCalendar` itself defaulted to `"primary"`. Apply the default where `selectedCalendar` is defined.

### F093
`packages/features/bookings/lib/handleNewBooking.ts:1078`

**Members' calendars are dropped when the organizer has no destination calendar**

If neither the event type nor the organizer has a destination calendar, `evt.destinationCalendar` is `null` (line 1067). `?.push` then silently discards `teamDestinationCalendars`, so no collective member's selected calendar receives the event. Build the array first and append the members' calendars even when it starts empty.

### F107
`packages/features/bookings/lib/handleCancelBooking.ts:449`

**Recurring cancellation repeats the whole delete pass for each calendar reference**

The recurring branch (lines 444-468) is now inside `for (const reference of bookingCalendarReference)`. It loops over all of the user's calendar credentials and all `updatedBookings`, and does not use the current `reference`. With N calendar references (one per host), the same deletions run N times. Google answers 410 for the repeats, so they are swallowed. Other providers may reject them and the error is only logged. Run the recurring pass once, outside the loop.

### F112
`packages/core/EventManager.ts:380`

**Destination calendars without credentialId now write to the primary calendar**

`DestinationCalendar.credentialId` is optional, and the public destination-calendars API does not set it. In this branch `createEvent(c, event)` passes no `externalId`.

Google now picks the calendar only by `cal.credentialId === credentialId`, which cannot match here, so it inserts into `"primary"` instead of the selected `externalId`. The reference also stores no `externalCalendarId`, which breaks later updates and deletes.

Pass `destination.externalId` through and have the service use it.

## Repository `~/.cache/wachiman-martian/repos/cal.com`, head `pr-11059`, base `bc89fe00ea84d20bedcec782f0701b9711dc8201`

### F002
`packages/app-store/webex/lib/VideoApiAdapter.ts:62`

**Webex refresh always rejects the minimal sync response**

The sync response is still validated with `webexRefreshedTokenSchema` (line 88). That schema requires `scope`, `token_type`, `refresh_token` and `refresh_token_expires_in` (lines 49-56).

The sync endpoint is meant to return only an access token and expiry date (`refreshOAuthTokens.ts:7`). Every Webex refresh in sync mode therefore fails with "Invalid refreshed tokens were returned".

Fix: validate the sync response with its own schema, and update only the access token and expiry.

### F077
`packages/app-store/office365calendar/lib/CalendarService.ts:263`

**Refresh failure now throws instead of logging; the `tokenResponse.success &&` guard is dead**

`parseRefreshTokenResponse` throws on an invalid response (`parseRefreshTokenResponse.ts:21-23`). The old branch that logged the zod error and the MS response was removed, so diagnostic output is lost. The `tokenResponse.success && tokenResponse.data` guard on line 264 can no longer be false. `getToken` now rejects where it used to return the old access token. Confirm this behaviour change is intended.

## Repository `~/.cache/wachiman-martian/repos/cal.com`, head `pr-14740`, base `b004587262e8221083bafbe9a0c515e7becaa7b3`

### F010
`apps/web/components/dialog/AddGuestsDialog.tsx:56`

**Validation error stays on screen after a successful add or dismissal**

`isInvalidEmail` is cleared only by Cancel. Enter an invalid address, click Add, correct it and click Add again: the error stays during the request, and `onSuccess` (lines 36-40) doesn't reset it. Reopening the dialog shows "Emails must be unique and valid" over an empty field. Closing with Escape or the overlay (line 61) also keeps the error and the typed values. Clear the error on a successful validation, and reset both states in `onOpenChange`.

### F013
`packages/trpc/server/routers/viewer/bookings/addGuests.handler.ts:158`

**Non-organizer add-guests silently skips the organizer's calendar update for references without a credentialId, and the handler still returns success**

The answer depends on the reference. A reference with a credentialId works: updateAllCalendarEvents loads the organizer's credential from the DB (EventManager.ts:851) and updates the event. That also means a non-organizer's request writes with the organizer's credential. A reference with a null credentialId is only matched against the caller's own credentials (EventManager.ts:872), so for a non-organizer nothing is updated. If the DB lookup returns nothing, updateEvent gets an undefined credential. getCalendar returns null for it and the result is success:false without a throw (CalendarManager.ts:328-348). The handler discards that result (addGuests.handler.ts:165), so the guests are stored and emailed and the response says success, but the organizer's real calendar event never gets them. Building the EventManager from the booking owner's credentials (booking.user.credentials, which the handler already loads) would fix this. Checking the returned results would stop the failure being silent. I did not read editLocation.handler.ts, which was listed as open.

How it breaks:
1. Attendee A, or a team owner, who is not booking.userId calls addGuests. The permission check passes at addGuests.handler.ts:46-56 and the guests are saved at addGuests.handler.ts:92-106.
2. The handler builds EventManager from ctx.user, the caller, with only the caller's credentials (addGuests.handler.ts:158-163). The constructor puts only those credentials into this.calendarCredentials. The booking owner's credentials are not loaded.
3. updateCalendarAttendees runs updateAllCalendarEvents (EventManager.ts:596-602, 807). It iterates the booking's `_calendar` references (EventManager.ts:829-838).
4. For a reference with credentialId = null, the else branch filters the caller's this.calendarCredentials by reference.type (EventManager.ts:871-874). The caller usually has no matching credential, so the loop body never runs and updateEvent is never called (EventManager.ts:875-878). The organizer's Google or Outlook event is not updated.
5. For a reference with a credentialId that is not among the caller's credentials, the code falls back to a DB lookup (EventManager.ts:849-856). If the credential is missing or has no appId, `credential` stays undefined (EventManager.ts:857). updateEvent(undefined, ...) is still called (EventManager.ts:870). getCalendar returns null for a missing credential (app-store/_utils/getCalendar.ts:27), so no calendar call is made and success stays false (CalendarManager.ts:328-348). Nothing is thrown.
6. If the DB lookup finds the credential, the organizer's credential is loaded and used for the write on behalf of the non-organizer. That update does happen, but it runs with the organizer's credential.
7. The handler awaits updateCalendarAttendees and ignores the returned EventResult[] (addGuests.handler.ts:165). It then emails the guests and returns { message: "Guests added" } (addGuests.handler.ts:168-173). The caller sees success while the calendar event has no new guests.

Question asked: When an attendee or team admin who is not the booking's organizer adds guests, does updateCalendarAttendees still update the organizer's real calendar event? Check what happens for references with a null credentialId and for the case where the credential lookup returns nothing and updateEvent gets an undefined credential. Is the failure silent while the handler returns success?

### F080
`packages/trpc/server/routers/viewer/bookings/addGuests.handler.ts:54`

**The event type's `disableGuests` setting is ignored**

When an organizer disables guests, the booking form hides the guests field (`packages/features/bookings/lib/getBookingFields.ts:232-235`). This handler never reads `booking.eventType.disableGuests`, and `isAttendee` is enough to pass the permission check. A booker can therefore book and then add guests anyway, from the list action or a direct call. Reject the mutation when `disableGuests` is set, at least for attendees.

### F085
`packages/trpc/server/routers/viewer/bookings/addGuests.schema.ts:5`

**No cap on guest count while any attendee may call the endpoint**

`guests: z.array(z.string().email())` has no `.max()`. The handler allows organizers, team admins and any attendee whose email equals `user.email` (lines 52-56). On a seated event, that is any seat holder. One call can add arbitrarily many addresses to the shared booking. `sendAddGuestsEmails` then sends one email per new guest and one to every existing attendee, from the organizer's name (attendee-add-guests-email.ts:20). Sibling `bookingsProcedure` (util.ts:19-65) only allows organizer or collective host. Consider a max length and confirm that attendees are meant to be allowed.

### F090
`packages/trpc/server/routers/viewer/bookings/addGuests.handler.ts:124`

**`evt.team` is never set for team events**

Booking creation sets `evt.team` for team event types (`handleNewBooking.ts:1024-1029`), but this `evt` doesn't. As a result, the `team?.members` loop in `sendAddGuestsEmails` (`email-manager.ts:531-537`) never runs. The attendee subject shows the organizer's name instead of the team's (`attendee-add-guests-email.ts:24`), and the calendar update gets no team data. Build `team` from the event type's team and hosts. If you do, keep hosts from also being mailed as attendees, and pass `teamMember` to the template at `organizer-add-guests-email.ts:31-34`.

### F095
`packages/emails/email-manager.ts:531`

**Team-member branch is dead for this caller**

`sendAddGuestsEmails` loops over `calendarEvent.team?.members` (lines 531-537). The only caller builds `evt` in addGuests.handler.ts:124-147 without a `team` field, so the loop never runs. Team members of a team event therefore get no organizer email. Either populate `team` in the handler or drop the branch.

### F098
`packages/trpc/server/routers/viewer/bookings/addGuests.handler.ts:99`

**Added guests are not saved to `booking.responses`, so rescheduling drops them**

Only `Attendee` rows are written. Rescheduling takes its values from `booking.responses` whenever that exists (`packages/features/bookings/lib/get-booking.ts:111`), and falls back to attendees only when it doesn't. Booking creation then takes guests from `responses.guests` (`handleNewBooking/getBookingData.ts:70`). For a normal booking with stored responses, the rescheduled booking will lack the people added here. Update `responses.guests` in the same write.

## Repository `~/.cache/wachiman-martian/repos/cal.com`, head `pr-14943`, base `917c7b0764f4c6bfdca95db2c5f73dbfdbe11757`

### F023
`packages/features/ee/workflows/api/scheduleSMSReminders.ts:184`

**Reminders skipped because SMS sending is locked count as failures and are deleted**

`twilio.scheduleSMS` returns `undefined` when `isLockedForSMSSending` is true (`packages/features/ee/workflows/lib/reminders/providers/twilioProvider.ts:90-95`). Its other path returns the Twilio response or throws, so this `else` branch is what handles locked users and teams.

For a locked team, two runs raise `retryCount` to 2 and the next run deletes the reminder. If the lock is lifted 30 minutes or more later, the reminders that were due within 7 days are already gone, although no send was ever attempted. Before this change they stayed and were scheduled after the unlock.

Do not increment `retryCount` for a lock skip. For example, have the provider distinguish "locked" from a failed send, or drop this `else` branch and count only thrown errors.

### F083
`packages/features/ee/workflows/api/scheduleSMSReminders.ts:168`

**Transient failures now permanently delete the reminder after two runs**

`twilio.scheduleSMS` returns undefined when the user or team is locked for SMS (twilioProvider.ts:92-95). It throws when `checkSMSRateLimit` trips (twilioProvider.ts:98-102) or when Twilio has a transient error. Each of these now bumps `retryCount`. Once it exceeds 1, the next run deletes the row at line 38-42, with no log and no signal to the user. A user who hits the monthly SMS limit, or has a short Twilio outage, silently loses the reminder. If that is the intent, keep it. Otherwise consider logging the deletion, or counting only errors that cannot succeed on retry.

## Repository `~/.cache/wachiman-martian/repos/cal.com`, head `pr-22345`, base `c9a47dd0cebd121ff73f24e1f8c1829579daf8e3`

### F116
`packages/lib/server/service/__tests__/insightsBooking.integration-test.ts:429`

**Caching tests removed while the caching code remains**

The `Caching` describe block was deleted, but `getAuthorizationConditions` (insightsBooking.ts:83-88) and `getFilterConditions` (insightsBooking.ts:90-95) still memoize in `cachedAuthConditions` and `cachedFilterConditions`. Nothing now checks that a second call reuses the first result. The old tests only used `toEqual` on the two results, so they were weak, but they did exercise the path. Consider keeping a test that asserts `toBe` (same reference) on repeated calls.

## Repository `~/.cache/wachiman-martian/repos/cal.com`, head `pr-22532`, base `30a92a4d66b417f7c19dee2b343099adc6e88aa6`

### F032
`packages/app-store/googlecalendar/lib/CalendarService.ts:1024`

**Extra write on every cache refresh, and the result looks unused by the new UI**

`fetchAvailabilityAndSetCache` is called from the webhook (`googlecalendar/api/webhook.ts:46`) and from `unwatchCalendar` (`CalendarService.ts:975`). It now also runs `selectedCalendar.updateMany({ where: { credentialId }, data: {} })` each time, which touches every SelectedCalendar row of the credential. This relies on Prisma bumping `@updatedAt` for an empty `data` object. The UI reads `CalendarCache._max.updatedAt` (`calendar-cache.repository.ts:173-188`), not `SelectedCalendar.updatedAt`. I could not find where the newly selected `updatedAt` and `googleChannelId` (`user.ts:899-900`, `getConnectedDestinationCalendars.ts:21-28`) are consumed. If nothing uses them, drop the write and the select additions. Webhooks can arrive in bursts, so this write is not free.

### F050
`packages/platform/atoms/selected-calendars/wrappers/SelectedCalendarsSettingsWebWrapper.tsx:130`

**Error-state card now honours disableConnectionModification**

The old error-branch code only checked `!delegationCredentialId`. The new `CredentialActionsDropdown` computes `canDisconnect = !delegationCredentialId && !disableConnectionModification` (`CredentialActionsDropdown.tsx:68`). `EventAdvancedTab.tsx:375` passes `disableConnectionModification={true}`. On that page a broken credential used to be removable, and it no longer is. If that is intended, fine, but the PR does not say so. Also, `actions` is now always a `<div className="flex w-32">`, which is empty when the dropdown returns null (lines 70-79 and 123-132).

### F075
`packages/trpc/server/routers/viewer/calendars/connectedCalendars.handler.ts:28`

**Handler builds CalendarCacheRepository directly, so the new mock method is never used**

The handler does `new CalendarCacheRepository()` and always queries `CalendarCache`. `CalendarCache.init` in `calendar-cache.ts:27-28` returns the real repository only when the cache is globally enabled, and returns `CalendarCacheRepositoryMock` otherwise. The mock's `getCacheStatusByCredentialIds` (`calendar-cache.repository.mock.ts:27`) is therefore dead code. With the cache feature disabled, leftover rows still make the UI show "Last updated" and offer "Delete cached data". Either go through `CalendarCache.init(null)` or drop the mock method and interface addition.

### F097
`packages/prisma/migrations/20250715160635_add_calendar_cache_updated_at/migration.sql:9`

**Existing cache rows report the migration time as "Last updated"**

`DEFAULT NOW()` stamps every existing `CalendarCache` row with the time the migration ran. A row written weeks earlier will then show "Last updated: <deploy time>" in the new menu until it is rewritten. A user looking into stale availability would be told the data is fresh.

The real write time can be recovered. The repository's upsert sets `expiresAt = now + 30 days` on both create and update (`calendar-cache.repository.ts:161,168`). Backfill after adding the column: `UPDATE "CalendarCache" SET "updatedAt" = "expiresAt" - INTERVAL '30 days';`

## Repository `~/.cache/wachiman-martian/repos/cal.com`, head `pr-7232`, base `d1440bb5d2f2190ad7ae1d26c165f970055b5370`

### F012
`packages/features/ee/workflows/api/scheduleEmailReminders.ts:19`

**Cron never sets the API key on @sendgrid/client, so deferred email cancellations fail in a cold process and the emails are still sent**

No. In a cold process the default @sendgrid/client has no API key, so the deferred cancellation at line 57 fails.

**Why:**
- The route keys only `sgMail` (line 19).
- I traced its imports (the templates, `@calcom/lib/server`, `locations`, prisma). None reaches `emailReminderManager.ts`, the only reminder code that calls `client.setApiKey`.
- The importers of that file are the booking handlers, the tRPC bookings and workflows routers and `reminderScheduler`. The cron route imports none of them.

**Where it works by accident:** in a long-running server, the call succeeds only if another route has already loaded `emailReminderManager.ts` into the same process. `packages/lib/Sendgrid.ts:57` can also overwrite the key on that shared client with a different one.

**Limit of the evidence:** `node_modules` is not in the snapshot. That `@sendgrid/mail` builds its own `new Client()` comes from my knowledge of the library, not from a file I read. The separate `sgMail` and `client` `setApiKey` calls at `emailReminderManager.ts:25-26` are consistent with it.

**Fix:** call `client.setApiKey(sendgridAPIKey)` next to line 19. Handling errors per reminder would also stop one failure from blocking the rest.

The `/v3/mail/batch` call at line 188 already had the same missing key before this change. The change makes cancellation depend on it too.

How it breaks:
1. A booking has an EMAIL reminder already scheduled in SendGrid: referenceId = batch X, scheduledDate = T. The booking is cancelled and the handler calls deleteScheduledEmailReminder(reminder.id, 'X') without immediateDelete (packages/features/bookings/lib/handleCancelBooking.ts:488).
2. Because immediateDelete is not set, the function makes no SendGrid call and only sets cancelled = true (packages/features/ee/workflows/lib/reminders/emailReminderManager.ts:225-232).
3. Within the hour before T, the 15-minute cron (.github/workflows/cron-scheduleEmailReminders.yml:8,19) reaches a serverless instance or fresh process that has loaded only this route. The route file is a bare re-export (apps/web/pages/api/cron/workflows/scheduleEmailReminders.ts:1), and nothing it imports leads to emailReminderManager.ts (packages/features/ee/workflows/api/scheduleEmailReminders.ts:2-14).
4. The route calls only sgMail.setApiKey (packages/features/ee/workflows/api/scheduleEmailReminders.ts:19). @sendgrid/mail holds its own Client instance, so the default export of @sendgrid/client imported at line 3 has no key. The only reminder code that keys it is emailReminderManager.ts:26, which is not loaded here.
5. The row is selected (cancelled = true, scheduledDate <= now + 1h), and POST /v3/user/scheduled_sends for batch X goes out without authorization and is rejected (packages/features/ee/workflows/api/scheduleEmailReminders.ts:44-64).
6. The catch only logs the error. The loop stops, so no other cancelled reminder is attempted and none is deleted (packages/features/ee/workflows/api/scheduleEmailReminders.ts:56-77). Later cold runs fail the same way.
7. At T SendGrid sends batch X, a reminder for a cancelled booking. A later run then deletes the row because scheduledDate <= now (packages/features/ee/workflows/api/scheduleEmailReminders.ts:34-41), which removes the record of the failed cancellation.

Question asked: When /api/cron/workflows/scheduleEmailReminders runs in a process or serverless bundle that never loaded emailReminderManager.ts, does the default @sendgrid/client used at line 57 have the API key, so that the deferred cancellation succeeds?

### F051
`packages/trpc/server/routers/viewer/workflows.tsx:9`

**`Prisma` import is now unused**

The only use of `Prisma` was `Prisma.BatchPayload`, which this change removes. `grep` finds `Prisma` only in the import at line 9. `PrismaPromise` (line 2) is still used at line 342. Both were `import type` before and are now value imports of type-only symbols. Drop `Prisma` and restore `import type` for `PrismaPromise`.

## Repository `~/.cache/wachiman-martian/repos/cal.com`, head `pr-8330`, base `93cb21f55a2a40d9116c014741f5679fbeff5fd9`

### F014
`packages/trpc/server/routers/viewer/slots.ts:143`

**Split shifts or midnight-crossing hours reject every slot**

The `.find` rejects a slot if it falls outside any working-hours entry for that weekday.

Example: a user works Monday 09:00-12:00 and 13:00-17:00 (UTC). For the 09:00 slot, the second entry gives `540 < 780`, so the slot is rejected. Every Monday slot fails against one of the two entries.

The same happens without split shifts. `getWorkingHours` splits hours that cross UTC midnight into two entries (`availability.ts:92-120`). A Mon-Fri 09:00-17:00 schedule in Sydney therefore has two entries covering most UTC weekdays, and those days lose all slots.

This applies to fixed hosts, including ordinary one-user events, and to round-robin hosts. Reject only when no entry for that day contains the slot.

### F047
`packages/lib/slots.ts:214`

**Override times get the DST correction twice**

The new offset is taken on the override's date, so it already includes DST. `buildSlots` then adds `organizerDSTDiff - inviteeDSTDiff` to every time again (lines 102-108).

Example: a London organizer, a UTC invitee, today in GMT, and an override 09:00-17:00 on a BST date. The conversion gives 480 (08:00Z, correct). `organizerDSTDiff` is -60, so the slot is emitted at 07:00Z.

`checkIfIsAvailable` then rejects 07:00 as outside the window, and the last hour of the override is never generated.

Exclude override ranges from the DST correction, or compute their offset on the same basis as the working hours.

### F094
`packages/trpc/server/routers/viewer/slots.ts:139`

**Working-hours check rejects every slot when a user has more than one availability row on a day**

`workingHours.find(...)` at :139-147 returns true, which means "outside working hours", as soon as ANY entry whose `days` includes the slot's UTC weekday does not contain the slot. The branch then returns `false` at :150.

`schedule.workingHours` is spread into `checkIfIsAvailable` from `userAvailability` (:488-492, :513-517). It comes from `getWorkingHours` (`packages/lib/availability.ts:76-124`), which pushes one entry per availability row.

Example: a host has Monday 09:00-12:00 and 13:00-17:00 (two rows), or a row that overflows into the next UTC day. For a slot at 10:00 the 13:00-17:00 entry has `start < workingHour.startTime`, so `find` returns true. For a slot at 14:00 the 09:00-12:00 entry does the same. Every slot on that day is dropped and the day shows no availability.

Before this PR such schedules worked, because `getSlots` already builds the slots from the union of the ranges. The fix is to treat the slot as inside working hours if it fits ANY entry for that day, and reject only when none fits. Use `.some` for the "inside" test and negate it, applied only when at least one entry matches the day.

The new test uses a single IST row per day, so it does not hit this.

### F100
`packages/trpc/server/routers/viewer/slots.ts:106`

**Two override ranges on one day reject every slot**

`dateOverrides.find` rejects a slot if it lies outside any one range for that date, not outside all of them.

Example: day D has overrides 09:00-12:00 and 14:00-17:00 (UTC). The 09:00 slot is inside the first range, but it ends before 14:00, so the second range makes the callback return true. The function returns false. Every slot in both ranges is rejected the same way, so the day shows no availability for that host.

`getUserAvailability` returns one entry per range (`getUserAvailability.ts:215-224`). Collect the ranges for the date and accept the slot if it fits inside at least one.

### F117
`packages/trpc/server/routers/viewer/slots.ts:110`

**Override date is formatted in the server's local timezone**

`dayjs(date.start)...format("YYYY MM DD")` formats in the process's local zone, while `slotStartTime` is in UTC.

Example: on a server running with `TZ=America/New_York`, an override starting at 03:30Z on D formats as D-1. It is then matched against the previous day's slots. This has no effect where the server runs in UTC.

Use `dayjs.utc(date.start)`, or format both sides in the organizer's timezone.
