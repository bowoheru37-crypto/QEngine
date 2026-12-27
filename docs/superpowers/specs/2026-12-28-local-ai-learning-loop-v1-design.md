# QEngine Local AI Learning Loop v1 — Design

- Status: **Design review required; implementation not started**
- Date: 2026-12-28
- Base: `main` at `d86052716b06577143fcc22fda04293c2aae2529`
- Branch: `feat/local-ai-learning-loop-v1`
- Tracking: [Issue #109](https://github.com/bowoheru37-crypto/QEngine/issues/109)

## 1. Intent

Close the gap between user-taught knowledge and deliberate quality feedback so QEngine can improve future generation guidance without pretending to train model weights. The loop must be understandable, user-controlled, private, bounded, deterministic where possible, and usable without a hosted AI provider.

The target flow is:

`successful generation → explicit user rating → optional aspect-specific feedback → deterministic preference proposal → user accept/edit/reject → canonical local memory → relevant retrieval on a later generation`.

A generation being displayed, saved, played, or exported is **not** a positive rating.

## 2. Current state and code touchpoints

- `src/lib/aiLearningMemory.ts` is the sole canonical browser-local, user-scoped memory owner. It already validates notes, isolates scopes, tolerates corrupt storage, bounds note count/storage/context, and retrieves built-in skills plus user-taught notes with lexical BM25/cosine scoring.
- `src/components/PromptStudioView.tsx` currently supports explicit note teaching/removal and passes retrieved context into generation. It does not yet collect a rating attached to the generated result.
- `src/App.tsx` owns the generation lifecycle and active generated game; the Prompt Studio switches to the generator view during generation. Feedback therefore belongs at the parent/result surface (or an equivalent result-level surface), not in a component that unmounts before the result is available.
- `docs/LOCAL_AI_GENERATION_CONTRACT.md` already requires explicit feedback, prohibits inferred positive feedback, and forbids autonomous source/model-weight mutation.

## 3. Approaches considered

1. **Extend the existing canonical memory (recommended).** Add a small, bounded feedback/proposal representation and explicit APIs to `aiLearningMemory.ts`; surface rating after a successful result; accept/edit/reject a generated preference proposal. This preserves one owner, local-only behavior and current retrieval.
2. **Create a separate feedback database/store.** Gives event analytics flexibility but duplicates persistence, scope isolation, retention, migration and deletion behavior. Rejected for v1 because the project explicitly requires one canonical memory owner.
3. **Remote learning service or automatic model fine-tuning.** Enables cross-device aggregation or weight updates but introduces network/provider dependency, privacy and cost concerns, model/data licensing, and unreviewed learning. Rejected for v1.

## 4. User experience and behavior

- After a successful generated result is available, show a compact optional rating control (for example: useful / needs improvement / not useful) and a small set of quality dimensions relevant to the result, such as gameplay/intent, visual identity, controls/mobile, performance, audio, and asset correctness.
- Rating is always deliberate; no default selection and no automatic submission.
- An optional short comment is sanitized and length-bounded. Do not save the full prompt, generated source, raw asset bytes, credentials, auth headers, or provider responses as feedback.
- A prompt/result correlation value may be a one-way digest of normalized prompt plus generation identity. It is metadata only, not a substitute for the user's actual feedback and not a retrievable copy of the prompt.
- A deterministic proposal summarizes only the selected rating/dimensions/comment into a candidate preference or pitfall note. The proposal is visible before persistence.
- The user can accept, edit, reject, or delete the resulting note. Only accepted/edited notes enter normal memory retrieval.
- Negative feedback must not be transformed into a positive preference. It may propose a pitfall/avoidance rule, clearly labeled for review.
- Feedback controls must be keyboard/touch accessible, responsive, localized in Indonesian, and not block generation or result interaction.

## 5. Data and API design

- Keep `src/lib/aiLearningMemory.ts` as the sole persistence and retrieval owner.
- Preserve loading of existing schema-version-1 memory. If feedback requires a schema extension, provide an explicit, tested migration with safe defaults and rollback/corruption handling; never silently discard existing notes.
- Feedback event retention is bounded (proposed maximum: 32 recent entries per user scope); note count, note length, context size and total serialized storage remain within the existing 48 KB budget.
- Proposed typed operations: record explicit feedback, build a deterministic preference proposal, accept/edit a proposal as a normal note, reject a proposal, and delete feedback/note data. Exact signatures are to be finalized after implementation-level inspection.
- Keep IDs non-secret and avoid putting user identifiers into visible UI. Use the existing `memoryScope` boundary; never share feedback across users or guest/auth scopes.
- Storage failure, quota exhaustion, invalid feedback, unsupported browser storage and schema migration errors must fail closed with clear non-sensitive UI feedback.

## 6. Safety, privacy and non-goals

- No automatic feedback from generation success, exposure, save, play duration or export.
- No automatic model fine-tuning, embedding claim, neural inference claim or provider call.
- No autonomous source-code, package, repository, credential, model-weight or deployment mutation.
- No cross-user pooling or remote analytics in v1.
- Feedback proposals are suggestions, not facts; explicit current prompt constraints always outrank memory.
- Existing deterministic BM25/cosine retrieval remains accurately described as lexical retrieval, not neural embeddings.

## 7. Acceptance criteria

1. Existing v1 memory loads unchanged; migration is deterministic and preserves all valid notes.
2. Feedback cannot be recorded without an explicit user action and valid rating.
3. Feedback is scoped to the active user/guest memory and cannot leak across scopes.
4. Feedback events and notes remain bounded by count, field length and total storage budget.
5. A successful generation can be rated from the result surface; cancelled/failed generations cannot accidentally receive a rating.
6. Identical feedback produces an identical proposal; no hidden random preference changes.
7. Only accepted/edited proposals enter retrieval; rejected proposals do not affect later generation context.
8. Prompt constraints override learned notes; negative feedback is not silently inverted.
9. Users can reject/delete feedback and accepted notes; corrupted/quota-full storage does not crash Prompt Studio.
10. Tests cover migration, bounds, isolation, sanitization, acceptance/rejection, retrieval effect, deletion and failure cases.
11. Focused tests, full project validation, typecheck/lint, build, security scan, Agent API/MCP and desktop/mobile E2E pass on the exact final branch head before PR is marked ready.
12. Physical low-end Android profiling and live local model quality remain separate acceptance gates; this feature must not claim to solve them.

## 8. Proposed implementation sequence (subject to design approval)

1. Confirm generation/result lifecycle and exact stable artifact metadata in `src/App.tsx`; choose the smallest result-level integration.
2. Add failing unit tests for feedback validation, bounds, migration, scope isolation and deterministic proposal behavior.
3. Implement typed feedback/proposal operations in the existing memory module only.
4. Add a result-level feedback surface with explicit submit and accept/edit/reject/delete actions.
5. Connect accepted notes to the existing `buildAiLearningContext` path; do not create a parallel prompt injection path.
6. Update contract docs, execution ledger, development log and Issue #109 with exact changed files, test evidence, current SHA and remaining gates.
7. Run focused RED/GREEN tests, full validation and exact-head CI; keep the PR Draft until all required checks and review gates are met.

## 9. Open implementation decisions

The builder may choose the minimal safe UI placement and digest mechanism after confirming the result lifecycle. Any change that would require new remote services, cross-device sync, a second memory store, automatic training, or wider data retention is out of scope and must return for approval.

## 10. Rollback

Keep schema migration reversible by preserving the v1 note shape and a tested migration path. If feedback UI or proposal logic fails, disable the new feedback surface and continue using the existing teach/retrieve/remove flow. Do not delete or rewrite existing user memory as part of rollback.
