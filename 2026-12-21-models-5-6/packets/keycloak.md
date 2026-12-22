# Findings to check: keycloak

## Repository `~/.cache/wachiman-martian/repos/keycloak`, head `pr-32918-flat`, base `272cfc68dcc88615396ae62ed1571918e9c58ad3`

### F046
`model/infinispan/src/main/java/org/keycloak/models/cache/infinispan/idp/InfinispanIdentityProviderStorageProvider.java:405`

**Update guard evaluates the wrapper's org-forced isEnabled(), so an update that hides a raw-eligible org IDP while organizations are disabled skips invalidation and the IDP reappears on re-enable**

Partly yes. The skip does happen with the realm-level organizations-disabled wrapper, but the harm is the opposite of your hypothesis.

**Update that sets enabled=true on a wrapped model: not reachable on the admin path.**
- `IdentityProviderResource.java:191` passes `update()` a plain model from `createConfig()`. Its `isEnabled()` is the raw value, not the wrapper's.
- In your sequence, `original` is false, but `updated` is true because B is raw-enabled and public. The `||` skip at :405 does not fire, so the login keys are invalidated.
- The in-repo callers that pass a wrapper to `update()` are `JpaOrganizationProvider.java:342` and `:371`, `OrganizationAdapter.java:198`, the migrator and tests. None of them sets enabled=true.
- On those paths the skip only fires when the IDP was already ineligible. I found no case where a raw-eligible IDP goes missing from the cached set.

**Realm-level organizations-disabled wrapper: this is the defect, and it is the same one patrol found at org level.**
- With organizations disabled, `original` from `getById(:91)` is a wrapper with `isEnabled()` forced to false. That happens even when the raw row is login-eligible and sits in the cached set.
- If the update makes the IDP raw-ineligible for a reason other than `enabled`, both predicates are false and :405 returns early. Those reasons are `hideOnLogin=true`, `linkOnly=true` or `BROKER_PUBLIC=false`.
- The stale id stays in the cached ORG_ONLY and ALL sets.
- After organizations are re-enabled, the IDP is served from the cache. The bean re-checks only `isEnabled()` at `OrganizationAwareIdentityProviderBean.java:75` and `:80`, so a hidden, link-only or non-public org IDP is shown on the login page.
- An update with `enabled=false` is masked, because the bean's `isEnabled()` re-check drops the IDP.

**Fix:** compare the raw eligibility of the stored model, not the wrapper. For example, evaluate the predicate on an unwrapped model (`idpDelegate.getById`) or on a copy of the IDP. Alternatively, drop the "both false" early return when organizations are disabled or the IDP is org-linked. Invalidating the `.idp.login.*` keys whenever organizations are toggled would also close it."

How it breaks:
1. Before the update, the cached ORG_ONLY id set is {A, B}. B is org-linked, raw enabled=true, public, and not hideOnLogin or linkOnly. getForLogin built the set from the raw delegate query at InfinispanIdentityProviderStorageProvider.java:229.
2. An admin disables organizations for the realm, so provider.isEnabled() is false. Nothing registers an invalidation of the `.idp.login.*` keys. The only registerInvalidation calls for those keys are at :386 and :416, which run on create, update and remove of an IDP.
3. The admin PUTs B with hideOnLogin=true (or linkOnly=true, or BROKER_PUBLIC=false). IdentityProviderResource.java:191 builds `updated` with RepresentationToModel.toModel (RepresentationToModel.java:861), which uses `providerFactory.createConfig()`. That is a plain model, not a wrapper. Its predicate is false because the hideOnLogin, linkOnly or public check fails.
4. update() reads `original` with getById at :91. That returns the wrapper from createOrganizationAwareIdentityProviderModel (:139/:141). Its isEnabled() is `org != null && provider.isEnabled() && ... && super.isEnabled()` (:441), which is false because organizations are disabled. getLoginPredicate().test(original) is therefore false even though the raw row is eligible.
5. At :405 both predicates are false, so the method returns without invalidating. Only registerIDPInvalidation(idpById) at :92 runs. That clears the per-id and per-alias entries, not the `.idp.login.*` list keys, so the cached set stays {A, B}.
6. The admin re-enables organizations. Nothing invalidates the login keys. getForLogin(ORG_ONLY) takes the cached branch at :233 and loads B through getById(B), which is fresh with hideOnLogin=true and now has a wrapper isEnabled() of true.
7. OrganizationAwareIdentityProviderBean.java:75 and :80 re-check only `idp.isEnabled()`. They do not re-check hideOnLogin, linkOnly or public. B is therefore rendered on the login page even though it was hidden, link-only or non-public in the DB.

Question asked: Patrol already covered one case: the IDP's org is disabled and the update hides it, so the stale entry shows it after the org is re-enabled. Beyond that case, can registerIDPLoginInvalidationOnUpdate decide to skip invalidation because the original model (from getById at :91) or the updated model is a wrapper whose isEnabled() is forced to false? That covers the realm-level organizations-disabled case, and an update that sets enabled=true on a wrapped model. If so, does the raw-eligible IDP then go missing from, or wrongly stay in, the cached ID set once organizations are re-enabled?

## Repository `~/.cache/wachiman-martian/repos/keycloak`, head `pr-33832-flat`, base `10aca5552314d6e5c9226f3c6d0107861c38c693`

### F006
`authz/client/src/test/java/org/keycloak/authorization/client/test/ECDSAAlgorithmTest.java:42`

**ES384 and ES512 tests use a P-256 key, and the round trip cannot catch encoder bugs**

`KeyPairGenerator.getInstance("EC").genKeyPair()` gives the JDK default curve (256-bit). `testES384` and `testES512` therefore sign with a 32-byte r and s and pad them to 48 and 66 bytes, so the real P-384 and P-521 widths are never produced. The test also only checks `asn1derToConcatenatedRS(concatenatedRSToASN1DER(x)) == x`. A symmetric error in the new encoder and decoder would still pass. Initialise a key pair on secp384r1 and secp521r1 for those cases. Also check that `java.security.Signature` verifies the DER output of `concatenatedRSToASN1DER`.

## Repository `~/.cache/wachiman-martian/repos/keycloak`, head `pr-36880-flat`, base `b7b84d75d16e91d3f56ec527a260c53c5dd4396c`

### F003
`services/src/main/java/org/keycloak/services/resources/admin/permissions/ClientPermissionsV2.java:244`

**Client grants stay in force after admin permissions are disabled on the realm**

Neither `hasPermission` overload checks `realm.isAdminPermissionsEnabled()`. `realmResourceServer()` still resolves once the switch is off, because `getAdminPermissionsClient()` depends only on the client-id attribute. The name lookup here still finds `Clients`.

So after an all-clients MANAGE grant, turning the switch off leaves `canManage()` true and the delegated admin can still create clients. The same applies to any client that has its own resource (line 214).

Return false from both overloads when admin permissions are disabled for the realm.

### F024
`server-spi-private/src/main/java/org/keycloak/authorization/AdminPermissionsSchema.java:94`

**Client resources have no readable display name**

Client resources are named with the client's internal id. `getResourceName` (lines 310-325) translates only the Users type. For Clients it returns `resource.getDisplayName()`, which is never set here. `PolicyResourceService` line 218 therefore gives no display name, so a permission's resource list identifies the client only by UUID. Add a Clients branch that returns the `clientId`, and "All clients" for the type resource.

### F039
`services/src/main/java/org/keycloak/services/resources/admin/permissions/ClientPermissionsV2.java:244`

**A permission on one client grants the same scope type-wide: VIEW on client A exposes every client, and MANAGE on A allows creating clients**

Breaks. Evaluating the type-level `Clients` resource also applies every per-client permission, because each one carries defaultResourceType=Clients. hasPermission(scope) therefore returns true for any scope X holds on any single client. I found nothing in the evaluator, the query, the permission provider or the decision collector that limits those grants to the permission's own resources. testManageOnlyOneClient grants only MANAGE on one client and never tries to create a client or a client scope (tests/base/src/test/java/org/keycloak/tests/admin/authz/fgap/PermissionClientTest.java:155-188), so it would not catch this.

The fallback in hasPermission(client, scope) evaluates the same `Clients` resource, so it would pick up A's scopes for a client B that has no resource of its own. It only gets that far if findByResource(Clients) at ClientPermissionsV2.java:219 is non-empty (PolicyEntity.java:59). I did not establish that an all-clients permission is linked to that resource, so the verdict does not depend on the fallback. This is from reading the code; nothing was run.

How it breaks:
1. A realm admin creates a scope permission with resources=[client A], resourceType=Clients, scopes=[view], and a user policy for delegated admin X. The policy stores config defaultResourceType=Clients (server-spi-private/src/main/java/org/keycloak/models/utils/RepresentationToModel.java:1234; authz/policy/common/src/main/java/org/keycloak/authorization/policy/provider/permission/ScopePolicyProviderFactory.java:90). Client A gets its own resource (RepresentationToModel.java:1423).
2. X requests GET /clients/{B}/client-secret, where B is a client X has no permission on. The endpoint calls requireView(B) (services/src/main/java/org/keycloak/services/resources/admin/ClientResource.java:340). canView(B) first calls the no-argument canView() (ClientPermissionsV2.java:78), which calls hasPermission(VIEW) (ClientPermissionsV2.java:87).
3. hasPermission(scope) loads the type-level resource named `Clients` and evaluates it with all of its scopes (ClientPermissionsV2.java:244-249). That resource has type `Clients` (server-spi-private/src/main/java/org/keycloak/authorization/AdminPermissionsSchema.java:249-250).
4. The evaluator adds every policy returned by findByResourceType("Clients") (server-spi-private/src/main/java/org/keycloak/authorization/policy/evaluation/DefaultPolicyEvaluator.java:74). The query filters only on resource server and defaultResourceType, not on the policy's resources (model/jpa/src/main/java/org/keycloak/authorization/jpa/entities/PolicyEntity.java:64), so A's permission is included. The permission provider does not filter by resource either (authz/policy/common/src/main/java/org/keycloak/authorization/policy/provider/permission/AbstractPermissionProvider.java:49-68).
5. A's user policy permits X. The collector adds the scope permission's `view` to grantedScopes without requiring containsResource (server-spi-private/src/main/java/org/keycloak/authorization/policy/evaluation/DecisionPermissionCollector.java:80-90). grantedScopes is non-empty, so a permission carrying `view` is returned (DecisionPermissionCollector.java:128-153).
6. canView() returns true, so requireView(B) passes and X reads B's secret. The client list also returns every client unfiltered (services/src/main/java/org/keycloak/services/resources/admin/ClientsResource.java:122-148).
7. With scopes=[manage] on A instead, canManage() (ClientPermissionsV2.java:73) is true and POST /clients passes requireManage() (ClientsResource.java:186), so X can create clients. canManageClientScopes() (ClientPermissionsV2.java:109) is also true, so X can create and update client scopes.

Question asked: When the type-level `Clients` resource is evaluated, can a permission granted on one specific client satisfy hasPermission(scope), or the fallback in hasPermission(client, scope), and so grant that scope on other clients or realm-wide? Answer breaks or safe.

### F048
`services/src/main/java/org/keycloak/services/resources/admin/permissions/ClientPermissionsV2.java:87`

**All-clients MANAGE does not grant viewing client scopes**

`canView()` checks only the VIEW scope. An admin holding only all-clients MANAGE passes `canManageClientScopes()` and `canView(ClientScopeModel)` (line 121 accepts MANAGE). The inherited `canViewClientScopes()` returns `canView()`, which is false.

As a result, `requireViewClientScopes()` returns 403 on the realm default client scopes (`RealmAdminResource` line 241), which the same admin may modify. `ClientScopesResource` line 93 also gives only the reduced list. The same admin can create client initial access tokens but cannot list them (`requireView`).

Accept MANAGE wherever view is checked.

### F086
`services/src/main/java/org/keycloak/services/resources/admin/permissions/ClientPermissionsV2.java:86`

**All-clients MANAGE permission does not imply canView(), so managers can change but not list client scopes**

`canView()` is `canViewClientDefault() || hasPermission(VIEW)` (l.86-88) and ignores the MANAGE permission. `canManageClientScopes()` (l.106-110) and `canView(ClientScopeModel)` (l.118-122) do accept MANAGE. `canViewClientScopes()` is `canView()` (ClientPermissions.java:489-491) and `canListClientScopes()` is `canView() || QUERY_CLIENTS` (ClientPermissions.java:258-260). `ClientScopesResource.java:91` and `RealmAdminResource.java:241` use those. Input: a user granted only an all-clients `manage` permission, with no view-clients/manage-clients/query-clients role. That user can create and modify client scopes (`requireManageClientScopes`) but gets 403 on listing them. The client list only works in the new test because `myadmin` has `query-users` (RealmAdminPermissionsConfig.java:34), which `canList()` accepts (ClientPermissions.java:243). In V1, MANAGE_CLIENTS implies view (ClientPermissions.java:287-289). Include `hasPermission(MANAGE)` in `canView()`, or the equivalent in the scope-view checks.

### F101
`services/src/main/java/org/keycloak/services/resources/admin/permissions/ClientPermissionsV2.java:148`

**canExchangeTo now throws, turning a 403 on client-to-client token exchange into a 500 under V2**

`ClientPermissionsV2.canExchangeTo` throws UnsupportedOperationException (l.148-150). `AbstractTokenExchangeProvider.java:276` calls `AdminPermissions.management(session, realm).clients().canExchangeTo(client, targetClient, token)` and expects a boolean. With V2 enabled, `management` returns MgmtPermissionsV2, and before this change `clients()` was the V1 `ClientPermissions`. That version finds no `client.resource.<id>` resource and returns false (ClientPermissions.java:336-340), so the request got `access_denied` 403 (AbstractTokenExchangeProvider.java:277-280). Now the exception escapes before that error handling, so a token exchange to another client returns a 500 on a server with V2 and token-exchange enabled. Return false (the denied path) instead of throwing, or keep delegating to the V1 behaviour.

## Repository `~/.cache/wachiman-martian/repos/keycloak`, head `pr-36882-flat`, base `1b28ac610dc16e0de14199f9ca5d2acdf7f3cc16`

### F074
`docs/guides/templates/kc.adoc:53`

**Appended `--features` replaces the user's own feature list**

The guide tells users to pass every option of their deployment to these commands, and the macro then appends `--features=rolling-updates` after `${parameters}`. A repeated option keeps only the last value in the config source (`ConfigArgsConfigSource.java:127`). So `--features=docker ... --features=rolling-updates` evaluates, and on the rebuild path builds, without `docker`.

Tell users to add `rolling-updates` to their existing `--features` list (for example `--features=docker,rolling-updates`) instead of adding a second flag. The metadata records only versions today, so the check result itself does not change.

### F087
`docs/guides/operator/advanced-configuration.adoc:448`

**Claim that the Operator fails without `rolling-updates` is not backed by Operator code**

The new CAUTION says the Operator "will fail" unless `rolling-updates` is enabled. I searched `operator/src/main` for compatibility or rolling-updates handling and found none. `UpgradeLogicFactory.create` (operator/src/main/java/org/keycloak/operator/upgrade/UpgradeLogicFactory.java:35-42) picks `RecreateOnImageChangeUpgradeLogic` or `AlwaysRecreateUpgradeLogic` from the CR. Neither calls `kc.sh update-compatibility`, and nothing checks the feature. A CR with `update.strategy: Recreate` and no feature therefore reconciles normally. Describe the real consequence, or say that the requirement only applies once the Operator runs the compatibility commands.

## Repository `~/.cache/wachiman-martian/repos/keycloak`, head `pr-37038-flat`, base `7ea067aae9be56cb2622bce6563864817c3dfeaf`

### F044
`services/src/main/java/org/keycloak/services/resources/admin/permissions/UserPermissionsV2.java:45`

**The ADMIN role was dropped from the canView(user) and canManage(user) checks**

Could this be a problem? The ADMIN role was dropped from the canView(user) and canManage(user) checks It would matter when hasOneAdminRole checks realm-management client roles only. A master-realm admin who holds only the `admin` realm role gets access only through the composites in the token. The review could not verify: Whether the realm `admin` role composite always carries manage-users/view-users into the token for the V2 tests and for master admins. Can you confirm?

### F079
`services/src/main/java/org/keycloak/services/resources/admin/permissions/GroupPermissionEvaluator.java:133`

**requireManageMembers javadoc names the wrong check**

The javadoc says it throws when `canManageMembership(group)` is false. The implementation checks `canManageMembers(group)` (GroupPermissions.java:376-379), which is a different scope.

## Repository `~/.cache/wachiman-martian/repos/keycloak`, head `pr-37429-flat`, base `f3c8e8f3487112f2c99aa78400430cce2d30be39`

### F031
`js/apps/account-ui/maven-resources/theme/keycloak.v3/account/messages/messages_en.properties:188`

**Account console now shows raw {0}/{1}/{2} for multivalued-size errors**

The account-ui bundle is served to the browser and interpolated by i18next, not by java.text.MessageFormat. `js/apps/account-ui/src/i18n.ts:25-43` creates an i18next instance with the default `{{ }}` interpolation, and `js/libs/ui-shared/src/user-profile/utils.ts:74-86` calls `t(key, {0:..,1:..,2:..})` with the server params. Every other key in this file uses the double-brace form (for example line 14 `'{{0}}' contains invalid character.`, line 27 `{{1}}`). This line was changed from `{{0}}`/`{{1}}`/`{{2}}` to single braces plus a `{2,choice,...}` MessageFormat expression. i18next will not substitute `{0}`, and `{2,choice,...}` is not an i18next construct. A user whose attribute violates the multivalued min/max sees the literal text `Attribute {0} must have at least {1} and at most {2} {2,choice,0#values|1#value|1<values}.` Single-brace/choice syntax only works for the server-rendered themes (login and admin messages under `themes/`). Keep `{{0}}`/`{{1}}`/`{{2}}` here and use a neutral plural, or use i18next plural keys.

## Repository `~/.cache/wachiman-martian/repos/keycloak`, head `pr-37634`, base `c22f76867f595f0f7c327376a66a08dca01949e8`

### F053
`services/src/main/java/org/keycloak/protocol/oidc/encode/DefaultTokenContextEncoderProvider.java:1`

**getShouldUseLightweightToken uses the session-context client, not the client argument of initToken**

Could this be a problem? getShouldUseLightweightToken uses the session-context client, not the client argument of initToken It would matter when For callers such as PolicyEvaluationService.java:289, the session-context client may be null (NPE) or differ from the token client (wrong 'lt'/'rt' flag). The review could not verify: What session.getContext().getClient() is during the admin policy-evaluation and KeycloakIdentity paths. Can you confirm?

## Repository `~/.cache/wachiman-martian/repos/keycloak`, head `pr-38446-flat`, base `85737f52b59aa2e3403c9b8e48acf71ccc5bfae3`

### F004
`server-spi/src/main/java/org/keycloak/models/utils/RecoveryAuthnCodesUtils.java:57`

**getCredential prefers the storage recovery codes even when new codes were saved locally, so the login prompt and exhaustion check use the wrong credential**

Breaks for a federated user whose storage exposes recovery codes but declines writes. The write falls back to local storage, but all three readers take the storage copy first. The prompt shows the wrong code number, and using up the local codes never triggers reconfiguration. I found nothing that removes or overrides the storage copy. If the storage also validates its old codes, those stay accepted after regeneration.

This is a regression for that setup: the removed lines read only the local credential for both the prompt and the exhaustion check. It needs a user storage provider with this behaviour. The test provider accepts recovery-code writes (BackwardsCompatibilityUserStorage.java:193-201), so it does not exercise this path.

Suggested fix: have getCredential prefer the local credential when one exists. Also delete any local recovery-codes credential when the storage accepts a write, so that old local codes cannot shadow the new storage ones.

How it breaks:
1. Precondition: a federated user's storage returns a recovery-codes credential from getCredentials with next code #5, and does not accept writes for that type (supportsCredentialType is false, or updateCredential returns false).
2. The user registers new codes 1..N. createRecoveryCodesCredential calls updateCredential (server-spi-private/src/main/java/org/keycloak/utils/CredentialHelper.java:125). The storage declines (model/storage/src/main/java/org/keycloak/credential/UserCredentialManager.java:91-92). The local fallback at :96-98 only uses CredentialInputUpdater providers, and RecoveryAuthnCodesCredentialProvider is not one (services/src/main/java/org/keycloak/credential/RecoveryAuthnCodesCredentialProvider.java:19-20). The result is false.
3. The new codes are therefore saved locally with next code #1 (CredentialHelper.java:129, RecoveryAuthnCodesCredentialProvider.java:39-42). Nothing removes or hides the storage copy.
4. At the next login, getCredential returns the storage copy first (RecoveryAuthnCodesUtils.java:57-61), so the form asks for code #5 (services/src/main/java/org/keycloak/forms/login/freemarker/model/RecoveryAuthnCodeInputLoginBean.java:17-21).
5. The user enters new code #5. The storage validator does not know the new codes (UserCredentialManager.java:70-72). The local provider only matches local code #1 (RecoveryAuthnCodesCredentialProvider.java:101-109, called from UserCredentialManager.java:76-77). The correct code for the prompted number is rejected.
6. If the user enters new code #1 anyway, the local provider accepts and consumes it (RecoveryAuthnCodesCredentialProvider.java:110-112). The authenticator then runs allCodesUsed on the storage copy, not the local one (services/src/main/java/org/keycloak/authentication/authenticators/browser/RecoveryAuthnCodesFormAuthenticator.java:80-85).
7. When the last local code is consumed, the storage copy still has codes. The empty local credential is not removed and CONFIGURE_RECOVERY_AUTHN_CODES is not added (RecoveryAuthnCodesFormAuthenticator.java:85-92). Later logins still prompt #5, and the local provider rejects every new code (RecoveryAuthnCodesCredentialProvider.java:105, :118).

Question asked: When a federated user's storage returns a recovery-codes credential from getCredentials but the codes actually written or matched are the local ones, does the login prompt, the exhaustion check or the reconfigure required action act on the wrong credential (breaks or safe)?

## Repository `~/.cache/wachiman-martian/repos/keycloak-greptile`, head `pr-1-flat`, base `30f804af450dec523909a52f2a4b97302d27f5cc`

### F084
`services/src/main/java/org/keycloak/authentication/authenticators/browser/WebAuthnConditionalUIAuthenticator.java:65`

**Overriding method lacks @Override**

`shouldShowWebAuthnAuthenticators` overrides `WebAuthnAuthenticator.shouldShowWebAuthnAuthenticators` (`WebAuthnAuthenticator.java:128`) but has no `@Override`. Adding it protects against a signature drift that would silently re-enable `ALLOWED_AUTHENTICATORS` during conditional login.
