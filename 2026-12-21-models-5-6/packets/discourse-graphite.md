# Findings to check: discourse-graphite

## Repository `~/.cache/wachiman-martian/repos/discourse-graphite`, head `pr-1`, base `3f71fa15c93bb0b751bb92abae1b5dc9a21bd4ca`

### F092
`app/controllers/uploads_controller.rb:67`

**Oversized animated GIFs are flattened to one frame when animated thumbnails are off**

With `allow_animated_thumbnails = false` and an animated GIF over `max_image_size_kb`, `downsize` uses `downsize_instructions`. That runs `convert #{from}[0]` (`app/models/optimized_image.rb:129`) and writes the result back over the upload.

Only the first frame survives. If it fits the limit, a still image is stored with no error. Before this change the user got a "too large" message.

Skip downsizing for animated GIFs that cannot be resized with their animation kept, and let the validator reject them. A setting about thumbnails should not decide whether the original upload keeps its animation.

### F102
`app/assets/javascripts/discourse/lib/utilities.js:182`

**Existing JS test asserts the old setting-based limit and will fail**

`test/javascripts/lib/utilities-test.js.es6:52-61` sets `max_image_size_kb = 5`, uploads a 10 KB image, and expects `validUpload` to return false with `file_too_large` and `max_size_kb: 5`. With the limit hard-coded to 10 MB the check passes, so `not(validUpload([image]))` fails. The test was neither updated nor removed. Update it to the new behavior, for example a file over 10 MB. Add a case showing that attachments still honor `max_attachment_size_kb`.

## Repository `~/.cache/wachiman-martian/repos/discourse-graphite`, head `pr-10`, base `913c3d6f636d02b3dd6c2c022ca1af2bec95d752`

### F028
`app/assets/javascripts/discourse/models/store.js.es6:197`

**`_ids` hydration drops the key and keeps undefined entries**

For a plural key, `obj[k].map` assumes an array. Lookups that find nothing return undefined, so the result can contain undefined entries. `hydrated || []` is dead because `map` always returns an array. `delete obj[k]` runs unconditionally, unlike the singular branch, which keeps the raw `_id` when nothing hydrates. Today only `EmbeddingSerializer` emits `*_ids` under `rest_serializer` (`app/serializers/embedding_serializer.rb:3`), so impact is limited. Filter out undefined entries, or keep the key when a lookup fails.

### F037
`app/assets/javascripts/admin/controllers/admin-embedding.js.es6:5`

**`saveChanges` is never triggered**

`embedding.hbs` wires only `addHost` and, through the row component, `deleteHost`. Each row saves itself, so `saveChanges` and its empty `update({})` are dead code.

### F057
`db/migrate/20150818190757_create_embeddable_hosts.rb:31`

**`change` with raw `execute` and data deletion cannot be rolled back**

The migration deletes the `embeddable_hosts` and `embed_category` settings with `execute` inside `change`. Rails cannot reverse `execute`, so `db:rollback` raises `IrreversibleMigration`. The original setting values are not recoverable after the DELETE. Use `up`/`down`, or declare it irreversible explicitly.

### F078
`spec/models/topic_spec.rb:1403`

**expandable_first_post? tests no longer exercise the host check**

`expandable_first_post?` no longer looks at hosts (`app/models/topic.rb:869`). The test 'is false if embeddable_host is blank' now passes only because `embed_truncate` defaults to false and `has_topic_embed?` is unstubbed. The nested context's `Fabricate(:embeddable_host)` on line 1409 has no effect on the result either. The behaviour change is that topics with an embed stay expandable after all hosts are deleted. If that is intended, remove the misleading example and the unused fabricate. The context title also has a typo ('emeddable').

### F089
`test/javascripts/store-test-placeholder:0`

**See store-test note**

See the finding on test/javascripts/models/store-test.js.es6.

## Repository `~/.cache/wachiman-martian/repos/discourse-graphite`, head `pr-2`, base `56abd247e1829cb6de82dfcc8ce04deb5f0d1e91`

### F026
`app/controllers/topics_controller.rb:107`

**Repeating the unsubscribe GET silently escalates the user from regular to muted**

Lines 107-111 decide the new level from the current level. Watching or tracking becomes regular. Regular becomes muted. The action is a GET reached from an email link (`config/locales/server.en.yml:1855`) and is not idempotent. Take a user at `tracking` who clicks the link: they go to `regular`. If they reload, press Back, or open the link again, the same URL runs again and sets `muted`. The user never asked for that, and the page text ("You will stop receiving notifications") does not say it. Mail scanners and link prefetchers that fetch the URL before the user clicks it have the same effect. Make the endpoint idempotent, for example with a fixed target level, or make the state change a POST/PUT behind a confirmation page like the sibling `mute`/`unmute`/`set_notifications` actions.

### F119
`app/controllers/topics_controller.rb:108`

**Watching or tracking users are told notifications stop, but they only drop to regular**

For a watching or tracking user the first click sets `regular`, not `muted`. The email says "To stop receiving notifications about this particular topic, click here", and the page says "You will stop receiving notifications for <title>".

At `regular` the user is still not muted:
- `PostAlerter` skips only muted rows (`app/services/post_alerter.rb:105`), so replies and mentions still notify.
- The mailing list job excludes only muted rows (`app/jobs/regular/notify_mailing_list_subscribers.rb:15-22`), so a mailing-list-mode user keeps receiving every post by email.

Either mute on click, or make the email and page text say what the new level actually is.

## Repository `~/.cache/wachiman-martian/repos/discourse-graphite`, head `pr-4`, base `62db063e1e1abe691313ab42682a68f796d63769`

### F020
`app/models/topic_embed.rb:48`

**import_remote opens the URL before checking its scheme**

`open(url)` runs before the `^https?://` check in `import`. `disqus.thor:148` passes `t[:link]` straight from the XML file, so a link starting with `|` would be executed as a command.

The retrieval path is protected by its host check. Validate the scheme here before opening.

### F027
`app/models/topic_embed.rb:32`

**Deleted embedded topic leaves a stale topic_embeds row: /embed/best 404s forever and PollFeed crashes on PostRevisor.new(nil)**

Nothing in the change prevents this. Both halves of the suspected sequence hold. Deleting a topic only soft-deletes it, and the topic_embeds row stays. /embed/best then raises NotFound for non-staff on every load and never enqueues a re-import. TopicEmbed.import gets a nil post from the default scope, so with changed content `PostRevisor.new(nil).revise!` raises NoMethodError. PollFeed does not rescue it, so one deleted embedded topic stops the hourly poll for every item after it. One mitigation: staff see the trashed topic because TopicView uses with_deleted for them. Fix: in import, treat a missing or trashed post/topic as no embed (destroy the stale row, or recreate), have topic_id_for_embed join to a live topic, and rescue per item in poll_feed.

How it breaks:
1. Feed item import creates the topic, post and a topic_embeds row (app/models/topic_embed.rb:22-28). The model has no dependent/cleanup hook and the table has no FK (db/migrate/20131217174004_create_topic_embeds.rb:3-11).
2. A staff member deletes the topic. PostDestroyer only soft-deletes: @post.trash!, then @post.topic.trash! for post_number 1 (lib/post_destroyer.rb:83,100). Nothing touches topic_embeds, so the row stays. Post and Topic have a default_scope of deleted_at IS NULL (lib/trashable.rb:5).
3. A non-staff visitor loads /embed/best?embed_url=X. topic_id_for_embed still returns the old id (app/models/topic_embed.rb:79), which is truthy, so the else branch is skipped and Jobs.enqueue(:retrieve_topic) never runs (app/controllers/embed_controller.rb:12-16).
4. TopicView.new calls find_topic, which only uses with_deleted for staff (lib/topic_view.rb:260-263). It returns nil, and check_and_raise_exceptions raises Discourse::NotFound (lib/topic_view.rb:300). Every load returns NotFound and the topic is never re-imported. Even if the job were enqueued, TopicRetriever would return early because the embed row exists (lib/topic_retriever.rb:37).
5. The hourly PollFeed calls TopicEmbed.import for the same URL (app/jobs/scheduled/poll_feed.rb:36). The embed row is found (app/models/topic_embed.rb:15), so the create branch is skipped and `post = embed.post` is nil because the post is trashed (line 32).
6. If the feed content hash differs from embed.content_sha1 (an edited article, or the footer changing), `PostRevisor.new(nil).revise!` runs (app/models/topic_embed.rb:34-36). should_revise? evaluates `@post.raw` on nil and raises NoMethodError (lib/post_revisor.rb:13,27).
7. poll_feed has no rescue around the each loop (app/jobs/scheduled/poll_feed.rb:31-37), so the exception aborts the whole poll and every later feed item is skipped. content_sha1 is never updated, so the same failure repeats every hour.
8. If the content is unchanged, there is no exception. import silently returns nil and the deleted topic is never recreated. The embed_url stays broken either way, until someone deletes the topic_embeds row by hand.

Question asked: After the topic or post of an existing TopicEmbed is deleted, does `TopicEmbed.import` (`embed.post` is nil, then `PostRevisor.new(nil).revise!`) or `EmbedController#best` (`TopicView.new` raising NotFound) leave that embed_url permanently broken, with no re-import and the feed poll aborting? Answer breaks or safe.

### F034
`app/views/layouts/embed.html.erb:4`

**embed.css and embed.js are not in the asset precompile list**

Production sets `config.assets.compile = false` (`config/environments/production.rb:23`). The precompile list (`config/application.rb:57-71`) includes neither `embed.css` nor `embed.js`.

After a production deploy, the `stylesheet_link_tag 'embed'` here points at an asset that was never built. That is an error on Rails 3.2, or a missing stylesheet on Rails 4. The `embed.js` that host sites are meant to include is not built either.

Add both to `config.assets.precompile`. Since third-party pages include `embed.js`, also make sure it is served under a stable, non-digest URL.

### F049
`app/views/embed/loading.html.erb:8`

**Loading page reloads forever and enqueues a job on every reload**

The loading view reloads every 30 seconds with no limit. Each reload hits `EmbedController#best`, which calls `Jobs.enqueue(:retrieve_topic, ...)` again (`app/controllers/embed_controller.rb:15`). If retrieval can never succeed (404 at the embed URL, `embed_by_username` pointing to no user, `TopicRetriever#invalid_host?` true), the visitor's page keeps polling for as long as it is open. Each tick enqueues another job. The 60-second Redis throttle only stops the fetch, not the enqueue, and staff skip the throttle. Fix: cap the number of reloads, or show a failure state.

### F072
`app/models/topic_embed.rb:36`

**Re-importing a URL whose post was deleted crashes**

`Post` is `Trashable`, with a default scope that hides deleted rows (`post.rb:16`, `trashable.rb:5`). When a moderator deletes an imported post, `embed.post` returns nil.

On the next content change, `PostRevisor.new(nil).revise!` calls `nil.raw` (`post_revisor.rb:27`) and raises `NoMethodError`. In `poll_feed` this aborts the loop, so every later item is skipped on every hourly run while that item stays in the feed.

Skip the embed when `post` is nil.

### F103
`spec/jobs/poll_feed_spec.rb:18`

**The URL and username requirement tests pass without those checks**

`requires feed_polling_url` and `requires embed_by_username` leave `feed_polling_enabled?` at its default of false (`site_settings.yml:355`). `poll_feed` is skipped for that reason alone. Stub the other two settings to valid values in each test.

### F113
`lib/topic_retriever.rb:26`

**Unauthenticated requests can create a new topic for every URL variant**

The throttle is keyed on the exact URL, and `TopicEmbed` is unique on the exact string.

Requests with a forged Referer and `embed_url=http://<host>/article?x=1`, `?x=2` and so on each pass the host check, fetch the same page and create another topic (`topic_retriever.rb:37-52`). Ordinary tracking parameters also create duplicates.

For a staff embed user nothing caps this. For a non-staff one, it uses up that account's topic quota, so real articles stop importing.

Normalize the URL (or use the page's canonical URL), and add a global limit on retrievals.

## Repository `~/.cache/wachiman-martian/repos/discourse-graphite`, head `pr-5`, base `98fa098e6fade3097a11fe7f99a98a4e6ffb4728`

### F055
`app/assets/stylesheets/common/base/topic-post.scss:280`

**Mobile custom-message -40px offset no longer matches the reduced description padding**

`.small-action-desc` used to have `padding: 0.5em 0 0.5em 4em`. This change makes it `padding: 0 1.5%` (line 280). `app/assets/stylesheets/mobile/topic-post.scss:520-522` still sets `.small-action .small-action-desc .custom-message { margin-left: -40px; }`. That offset was meant to pull the message back into the old 4em left padding (about 50px at the 0.9em font size). With about 1.5% padding the message now extends roughly 35px past the left edge of the description box. The avatar icon is 45px wide (line 273), so it sits right next to the description in the flex row. On mobile, a small action that carries a custom message, such as a moderator close or warning note, will overlap the icon. I did not find any other override of this padding in `mobile/`. Remove or adjust the negative margin in the mobile file together with this padding change.

### F067
`app/assets/stylesheets/common/base/topic-post.scss:280`

**On mobile, a small-action custom message now overlaps the icon**

`mobile/topic-post.scss:520-522` still sets `.custom-message { margin-left: -40px }`, which relied on the old `4em` left padding removed here.

The description now starts right after the icon column (the icon is 45px wide), with only `1.5%` padding. The message is therefore pulled about 35px into that column. `align-items: center` also places the icon halfway down the whole description, so a message of a few lines runs under the clock or lock icon.

**Fix:** remove the mobile `-40px` margin.

### F073
`app/assets/stylesheets/common/base/topic-post.scss:292`

**Multi-paragraph custom messages lose the space between paragraphs**

`.custom-message p { margin: 0 }` applies to every paragraph of the cooked message (`small-action.hbs:15-17`). A message with two or more paragraphs now renders as one run of lines.

To keep the tighter outer spacing, zero only the first paragraph's top margin and the last paragraph's bottom margin.

### F110
`app/assets/stylesheets/common/base/topic-post.scss:264`

**Delete/edit buttons no longer sit at the right edge once .small-action-desc is a flex item**

`.small-action` is now a flex container (lines 264-265). `.small-action-desc` is therefore a flex item with the default `flex: 0 1 auto`, so its width shrinks to fit its content. The delete and edit buttons are rendered inside it (`app/assets/javascripts/discourse/templates/components/small-action.hbs:5,8`) and use `float: right` (line 309). Before, the description was a full-width block, so the buttons floated to the far right of the row. Now they float to the right edge of the shrink-wrapped description, directly after the text. Add `flex: 1` to `.small-action-desc` to keep the old placement. If the buttons are meant to sit next to the text, ignore this.

## Repository `~/.cache/wachiman-martian/repos/discourse-graphite`, head `pr-8`, base `4975fc28903a84418f546b2809370f19abf10e08`

### F016
`app/controllers/admin/groups_controller.rb:25`

**Alias level chosen when creating a group is silently discarded**

The new-group form shows the alias level combo, and `create()` sends `alias_level` (`group.js:62-72`). `create` only reads `name` and `visible`, so the group is saved with the default level 0 (nobody).

The client model keeps the chosen value, so the form still looks saved after creation. The old action ignored it too, but this rewrite is the place to fix it: assign `alias_level` as `update` does on line 37.

### F035
`app/controllers/admin/groups_controller.rb:90`

**remove_member skips GroupUser destroy callbacks, so groups.user_count drifts. add_members raises on an existing member after earlier users were added.**

The integer form of `delete` works in Rails 4.1.8. It runs `find` first, so a non-member id raises RecordNotFound (a 404 through ApplicationController, application_controller.rb:63), not a silent no-op. A non-member `user_id` is therefore not a silent success, but it is not corruption either. Two defects remain. (1) `has_many :through` delete uses `delete_all`, so GroupUser's counter_cache callback never runs and groups.user_count is not decremented. `Group#remove` used `destroy` and kept it in sync, so this regresses. The Rails internals come from memory because the gem source is not in the snapshot. (2) `add_members` has no already-a-member check. A duplicate triggers the unique-index error mid-loop, after earlier names were already committed. Unknown usernames are skipped silently (`find_by_username` returns nil), which is acceptable. primary_group_id is not cleared by remove_member, but the old patch path did not clear it either. `Group#remove` never touched it, and only `destroy_deletions` (via `usernames=`) did. The primary_group_id part of the suspected sequence is therefore not a regression from the patch path. It is still a real gap: removing a user from their primary group leaves users.primary_group_id pointing at it.

How it breaks:
1. Admin sends DELETE remove_member with group_id=G (non-automatic, user_count=3) and user_id=5, who is a member. The controller reaches app/controllers/admin/groups_controller.rb:90 `group.users.delete(user_id)`.
2. Rails 4.1.8 (Gemfile.lock:30, 307) resolves the integer with `find` on the association, then runs the has_many :through delete path. That path removes the group_users row with `scope.delete_all` (no callbacks) because `has_many :users, through: :group_users` at app/models/group.rb:8 has no :dependent option. This is from memory of the Rails 4.1 source, which I could not read here.
3. app/models/group_user.rb:2 maintains `user_count` through `belongs_to :group, counter_cache: "user_count"`. That counter is updated by GroupUser create/destroy callbacks, and `delete_all` does not run them. Groups has no `users_count` or `group_users_count` column for the through-delete counter update to touch. The row is gone but groups.user_count stays at 3.
4. BasicGroupSerializer exposes user_count (app/serializers/basic_group_serializer.rb:2), and the admin index and group UI read it, so they show a stale count. The only reset is `Group.reset_counters` in the automatic-group refresh (app/models/group.rb:141), which never runs for custom groups. The old path, `Group#remove` (app/models/group.rb:277), used `.each(&:destroy)`, which does fire the counter callback.
5. add_members: the usernames list is `a,b`, where `a` is a new user and `b` is already a member. At app/controllers/admin/groups_controller.rb:71-75 each name goes through `group.add(user)`, which calls `users.push` (app/models/group.rb:273).
6. `a` is inserted and committed. `b` hits the unique index `index_group_users_on_group_id_and_user_id` (app/models/group_user.rb:18), and GroupUser has no uniqueness validation. This raises ActiveRecord::RecordNotUnique, which returns a 500. The list is only partly applied and the admin gets an error. The old patch path had the same `group.add`, so this is not new.

Question asked: Does `group.users.delete(user_id)` with a bare integer remove the group_users row for that user in this Rails version, and does `add_members` reliably add each user? Specifically: what happens when the user is already a member, when the username is unknown, and when `user_id` is not a member? Are the other membership side effects (user_count, primary_group_id) kept in sync the way `Group#remove` and `destroy_deletions` do it?

### F056
`app/controllers/admin/groups_controller.rb:73`

**Adding a user who is already a member raises instead of being ignored**

`group.add` is `self.users.push(user)` (`group.rb:272-274`), which inserts a `group_users` row without checking for one. `GroupUser` has no validation, and `(group_id, user_id)` has a unique index (`group_user.rb:18`).

The selector does not exclude current members. Submitting `alice,bob`, where `bob` is already a member, therefore raises `RecordNotUnique` (a 500). `alice` has already been inserted by then, and the client only reloads on success, so the list does not show that.

The old `usernames=` path inserted only `expected - current`. Skip users who are already in the group.

### F060
`app/controllers/groups_controller.rb:22`

**Public group members page now stops at 50 members with no way to see the rest**

`members` now defaults to 50 for every group. Before, only automatic groups were limited (to 200).

The public page calls `findMembers()` once (`group-members.js.es6:11`), with `limit: 50` and `offset: 0` (`group.js:10-11`). `group/members.hbs` has no pager or load-more, and the group-members route has no paging actions. Only the admin screen got next/previous controls.

In a group with 51 or more members, visitors see the first 50 as if that were the whole list. Add paging or load-more to the public page.

### F066
`app/assets/javascripts/admin/controllers/admin-group.js.es6:4`

**usernames input state is never reset**

`usernames` is a plain property on the singleton controller. `addMembers` does not clear it (the TODO on line 62 admits this) and `setupController` in the route does not reset it. Names typed or added for one group stay in the selector when the admin opens another group, and one click on Add sends them to that group. Reset `usernames` in `setupController` and after a successful add.

### F115
`app/controllers/admin/groups_controller.rb:38`

**A PATCH using the old `changes` format now hides the group and reports success**

`resources :groups` still routes PATCH to `update`. The `request.patch?` branch that handled `changes[add]` and `changes[delete]` is gone.

An existing API client sending `PATCH /admin/groups/5` with `changes[add]=bob` sends no `visible` param. `params[:visible] == "true"` is then false, so the group becomes invisible, nobody is added, and the response is success.

I found no caller in the repository's JavaScript, so this depends on external API users. Only assign `visible` when the param is present, and reject requests carrying `changes`.

## Repository `~/.cache/wachiman-martian/repos/discourse-graphite`, head `pr-9`, base `728845d008f06828630a632e5c7d67e11bf15deb`

### F022
`config/initializers/i18n.rb:17`

**Translation cache key ignores the site's default locale**

The fallback chain now depends on `SiteSetting.default_locale`, which is stored per site (`lib/site_setting_extension.rb:24-26`). The process-wide LRU key in `lib/freedom_patches/translate_accelerator.rb:72` contains only the key, `config.locale` and the backend id, and it caches the result of the fallback lookup (lines 74-75).

In a multisite process, take site A with default `de`, site B with default `es`, and a key missing in `fr`. An `I18n.t(key)` for an `fr` user on A caches the German string, and an `fr` user on B is then served German.

On a single site the same happens after an admin changes the default locale: the old language stays until the entry is evicted or `I18n.reload!` runs. I found no reload hooked to that setting.

Add the fallback chain to the cache key, for example `I18n.fallbacks[config.locale].join(',')`.

### F045
`app/controllers/application_controller.rb:159`

**Fallback locales are only loaded in web requests, not in background jobs**

The accelerator loads only `config.locale` on demand (lib/freedom_patches/translate_accelerator.rb:68). This PR adds loading of the fallback locales (`:en` and the site default) only in `ApplicationController#set_locale` (line 159). `Jobs::Base` sets `I18n.locale = SiteSetting.default_locale` at app/jobs/base.rb:151 and never calls `I18n.fallbacks.ensure_loaded!`. Mailers and `I18n.with_locale` callers such as lib/post_destroyer.rb:102 have the same gap. Suppose a Sidekiq process has default_locale `de` and a key is missing from `de`. The fallback to `:en` finds nothing because `:en` was never loaded in that process, so the caller gets `translation missing: ...` instead of English. The accelerator's cache (translate_accelerator.rb:74-76) then stores that string under `key+locale+backend`. Even if `:en` is loaded later, the cached miss is not refreshed. I did not check whether anything else in a Sidekiq process loads `:en`. Calling `I18n.fallbacks.ensure_loaded!` in the job thread (base.rb:151), or loading the fallbacks inside `I18n.translate`, would cover these paths.
