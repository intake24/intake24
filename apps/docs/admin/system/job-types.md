# Job types

Jobs types available in system.

- [Job types](#job-types)
  - [CleanRedisStore](#cleanredisstore)
  - [CleanStorageFiles](#cleanstoragefiles)
  - [FeedbackSchemesSync](#feedbackschemessync)
  - [JobStatusNotification](#jobstatusnotification)
  - [LanguageTranslationsSync](#languagetranslationssync)
  - [PurgeExpiredTokens](#purgeexpiredtokens)
  - [Resource export](#resource-export)
  - [SurveySchemesSync](#surveyschemessync)
  - [UserPasswordResetNotification](#userpasswordresetnotification)
  - [UserEmailVerificationNotification](#useremailverificationnotification)

## CleanRedisStore

`CleanRedisStore` wipes the specific redis stores. e.g. `cache` or `session`

```json
{
  "store": "cache" | "session"
}
```

## CleanStorageFiles

`CleanStorageFiles` wipes temporary storage files, e.g. `downloads` and `uploads` folders.

```json
{}
```

## FeedbackSchemesSync

`FeedbackSchemesSync` synchronizes existing feedback schemes with default values.

:::tip
This needs to be run if feedback scheme structure changes, e.g. new non-optional properties are added, so all database records are synced to use same structure.
:::

```json
{}
```

## JobStatusNotification

`JobStatusNotification` sends an email about a finished job or a failed scheduled task. It is queued automatically.

- Users are emailed when a job they started completes or fails. The email is not sent if the user has turned off email notifications, has a disabled account, or has no email address.
- Users with the [`system-support`](/admin/acl/resources#special-purpose-permissions) permission are emailed about failed scheduled tasks, failed jobs without a user, and failed automatic jobs such as survey submissions.
- Survey support is emailed about failed survey webhooks: users with `support` access to the survey, otherwise the survey's support email, otherwise users with the `globalsupport` permission. Support users who turned off email notifications are skipped, and nobody else is emailed in their place.

Each scheduled task, job type and survey with failing webhooks sends at most one email per hour. Every failed survey submission is sent.

```json
{
  "jobId": string
}
```

For a scheduled task, which has no job record:

```json
{
  "task": {
    "id": string,
    "name": string,
    "type": string,
    "error": string,
    "startedAt": string | null,
    "completedAt": string
  }
}
```

## LanguageTranslationsSync

`LanguageTranslationsSync` synchronizes database language translation records with built-in English translation.

:::tip Built-in translations update
This needs to be run if object structure changes, so all database records are synced to use same structure.
:::

```json
{}
```

## PurgeExpiredTokens

`PurgeExpiredTokens` cleans expired `personal access` and `refresh` tokens, that don't need to be hold in database store anymore.

```json
{}
```

## Resource export

`ResourceExport` allows to export specific resource data as CSV-file.

```json
{
  "resource": string,
}
```

**Exportable resources**

- As served sets
- As served set images
- Drinkware sets
- Drinkware set scales
- Drinkware set volumes
- Food groups
- Guide images
- Guide image objects
- Image maps
- Image map objects
- Languages
- Locales
- Nutrient types
- Standard units
- Surveys

## SurveySchemesSync

`SurveySchemesSync` synchronizes existing survey schemes with default values.

:::tip
This needs to be run if survey schemes structure changes, e.g. new non-optional properties are added, so all database records are synced to use same structure.
:::

```json
{}
```

## UserPasswordResetNotification

`UserPasswordResetNotification` is triggered when user requests password reset.

```json
{
  "email": string,
  "userAgent"?: string
}
```

## UserEmailVerificationNotification

`UserEmailVerificationNotification` is triggered when new user signs up.

```json
{
  "email": string,
  "userAgent"?: string
}
```
