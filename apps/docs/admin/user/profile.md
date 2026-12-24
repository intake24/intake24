---
{ "outline": { "level": [2, 3] } }
---

# Profile

Profile allows user to see the profile information and perform profile-related changes.

## Information

- `email` - user's email address
- `name` - user's name
- `phone` - user's phone number

### Change password

User can change their password by entering the current password and the new password twice.

## Access

- `assigned roles` - list of roles that user was assigned to

- `assigned permissions` - list of permissions that user was granted

## Settings

- `language` - user's preferred language

- `email notifications` - emails about finished jobs and, for support users, about failures

- `push notifications` - browser notifications about finished jobs. This setting applies only to the browser it is changed in. `Test` sends a test notification to all browsers where the user has it turned on.

## Multi-factor authentication

Multi-factor authentication can be set up by adding at least one authentication method and then enabling the multi-factor authentication toggle.

To set up your multi-factor authentication, log into the admin tool, then click on `Profile` at the top right of the screen. Scroll down to the `Multi-factor authentication` section then click on `Add Device`. From there you can add your preferred methods.

Once you have set up your device, you will be able to select the `Enable multi-factor authentication` setting under your Profile page.

:::warning
It is encouraged to set up more than one multi-factor authentication method to avoid being locked out of your account in case your primary method is unavailable.
:::

### One-time password (OTP)

One-time password (OTP) authentication method can be set up by installing an authenticator app (e.g. `Google Authenticator`, `MS Authenticator`, `Ente Auth` etc) and scanning the QR code or entering the secret key manually.

### Passkey (FIDO2 / WebAuthn)

Several `FIDO2` / `WebAuthn` authentication methods are available based on user's browser / platform support:

- platform `passkey` authentication flows (e.g. fingerprint, face recognition, PIN) - available on supported mobile devices and desktop platforms

- hardware security key (e.g. YubiKey)

### Backup codes

Backup codes can be used as a fallback authentication method when other methods are unavailable. Each code can be used only once. It is recommended to generate backup codes and store them in a safe place when setting up multi-factor authentication.

### Duo Security

Optionally, [Duo Security](https://duo.com) can be used as a multi-factor authentication provider. Intake24 supports [Universal Prompt](https://duo.com/docs/duoweb) authentication method.

Check that relevant intake24 instance has this option available, configured and that user is enrolled in Duo Security.

:::tip To set up Duo Security as a multi-factor authentication provider:

- create Web SDK application in Duo Security admin panel

- configure intake24 to use [Duo Security as an authentication provider](/config/api/security#duo-provider-settings)

- user's `email` is passed to Duo Security as a primary identifier -> Duo user accounts need to hold the email as primary identifier or as an additional alias
  :::
