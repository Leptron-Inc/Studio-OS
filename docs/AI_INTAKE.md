# AI intake ("Paste a chat")

> **Status: deferred to v2.** Deployed to production with the flag off; owners and managers see a disabled "Coming soon" button. Do not set any `AI_INTAKE_*` variable until the AWS setup, a real-chat test and a privacy text review are done.

Reads a pasted WhatsApp chat and **pre-fills** the enquiry form. A person reviews it and presses Add; nothing is saved or sent by the model.

## Turning it on (server env only, never `NEXT_PUBLIC_`)

| Variable | Meaning |
|---|---|
| `AI_INTAKE_ENABLED` | `1` to show the feature. Anything else (or unset) is off. **Keep it off in production until you have tested.** |
| `AI_INTAKE_AWS_ACCESS_KEY_ID` | Access key of the dedicated IAM user. |
| `AI_INTAKE_AWS_SECRET_ACCESS_KEY` | Its secret. Never logged, never returned. |
| `AI_INTAKE_AWS_REGION` | Region of the model, e.g. `ap-south-1` or `us-east-1`. |
| `AI_INTAKE_MODEL_ID` | The one Bedrock model (or inference profile) ID to call. |

If any of the four AWS values is missing, the feature is off and the form falls back to the plain "fill it in by hand" flow.

Local tests only: `AI_INTAKE_MOCK=1` uses a built-in fake model. It is refused unless the Supabase URL is on this machine and the build is not a production build.

## IAM policy (dedicated user, one model)

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": "bedrock:InvokeModel",
    "Resource": "<ARN of the one model, or of the inference profile plus the model ARNs it routes to>"
  }]
}
```

The app uses the Bedrock `Converse` call, which is authorised by `bedrock:InvokeModel`. No tools are given to the model.

## What is stored and logged

- `ai_usage`: studio, user, **length** of the paste, outcome. Never the text.
- Logs: outcome and length only. Never the text, keys or model output.
- The lead keeps the original paste in `raw_message` (source `ai_paste`), as the studio's own data.

## Limits

- 8,000 characters per paste; 15 s per model attempt, one retry only on a 5xx.
- 20 per rolling hour and 100 per rolling 24 hours per studio (`ai_intake_allow`, checked before the model is called).

## Tests

- `npx playwright test` runs with the flag ON and the mock model (`e2e/ai-intake.spec.ts`).
- `npx playwright test -c playwright.flag-off.config.ts` runs with NO `AI_INTAKE_*` variable, like production (`e2e/ai-intake-off.spec.ts`): the disabled "Coming soon" button for owners and managers, nothing for crew, no dialog, no server call. Run it after the main suite, not at the same time.
