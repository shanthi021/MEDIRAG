import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

function setupTempServer() {
  const dir = mkdtempSync(join(tmpdir(), "medrag-crud-test-"));
  const dbPath = join(dir, "medrag.sqlite");
  const { server, store } = createApp(dbPath);
  return new Promise(resolvePromise => {
    server.listen(0, "127.0.0.1", () => {
      const baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolvePromise({
        baseUrl,
        store,
        dbPath,
        cleanup: () =>
          new Promise(done => {
            server.close(() => {
              store.close();
              rmSync(dir, { recursive: true, force: true });
              done();
            });
          })
      });
    });
  });
}

async function apiJson(baseUrl, path, { method = "GET", token = "", body = undefined } = {}) {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  return { status: res.status, data };
}

test("Comprehensive CRUD, Profile/Password, Drafts, Case Soft-Delete/Retention, Doctor Reassignment & Notification Deletion with strict RBAC", async () => {
  const ctx = await setupTempServer();
  try {
    // 1. Register two doctors and two patients
    const doc1 = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "doctor",
        fullName: "Dr. Aditya Sharma",
        email: "aditya@test.local",
        password: "Password123!",
        requireCompleteProfile: true,
        profile: {
          primarySpecialization: "Neurologist",
          additionalSpecializations: ["General Physician"],
          qualification: "DM (Neurology), MBBS",
          registrationNumber: "NMC-9910",
          yearsExperience: 10,
          hospital: "Metro Neuro Clinic",
          consultationAvailability: "Mon-Fri, 09:00-17:00"
        }
      }
    });
    assert.equal(doc1.status, 201);
    const doc1Token = doc1.data.token;
    const doc1Id = doc1.data.user.doctorId;

    const doc2 = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "doctor",
        fullName: "Dr. Sneha Patel",
        email: "sneha@test.local",
        password: "Password123!",
        requireCompleteProfile: true,
        profile: {
          primarySpecialization: "Internal Medicine Specialist",
          qualification: "MD, MBBS",
          registrationNumber: "NMC-8822",
          yearsExperience: 7,
          hospital: "City Care Hospital",
          consultationAvailability: "Mon-Sat, 10:00-18:00"
        }
      }
    });
    assert.equal(doc2.status, 201);
    const doc2Token = doc2.data.token;
    const doc2Id = doc2.data.user.doctorId;

    const pat1 = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "patient",
        fullName: "Neha Kulkarni",
        email: "neha@test.local",
        password: "Password123!",
        profile: { age: 29, sex: "Female", doctorId: doc1Id }
      }
    });
    assert.equal(pat1.status, 201);
    const pat1Token = pat1.data.token;

    const pat2 = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "patient",
        fullName: "Ravi Teja",
        email: "ravi@test.local",
        password: "Password123!"
      }
    });
    assert.equal(pat2.status, 201);
    const pat2Token = pat2.data.token;

    // 2. Profile Edit (Patient + Doctor) including valid avatar data URL & Password change
    const patProfUpdate = await apiJson(ctx.baseUrl, "/api/profile", {
      method: "PUT",
      token: pat1Token,
      body: {
        fullName: "Neha Kulkarni-Rao",
        age: 30,
        phone: "+91-9876543210",
        medicalHistory: "Migraine history",
        allergies: "Sulfa",
        avatarUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
      }
    });
    assert.equal(patProfUpdate.status, 200);
    assert.equal(patProfUpdate.data.user.full_name, "Neha Kulkarni-Rao");
    assert.equal(patProfUpdate.data.user.profile.age, 30);
    assert.ok(patProfUpdate.data.user.avatar_url.startsWith("data:image/png;base64,"));

    const docProfUpdate = await apiJson(ctx.baseUrl, "/api/profile", {
      method: "PUT",
      token: doc1Token,
      body: {
        fullName: "Dr. Aditya Sharma, MD",
        primarySpecialization: "Cardiologist",
        additionalSpecializations: ["Neurologist"],
        qualification: "DM (Cardiology & Neurology)",
        yearsExperience: 12,
        consultationAvailability: "Mon-Sat, 08:00-16:00"
      }
    });
    assert.equal(docProfUpdate.status, 200);
    assert.equal(docProfUpdate.data.user.profile.primarySpecialization, "Cardiologist");
    assert.equal(docProfUpdate.data.user.profile.yearsExperience, 12);

    // Password change test
    const badPw = await apiJson(ctx.baseUrl, "/api/profile/password", {
      method: "POST",
      token: pat1Token,
      body: { currentPassword: "WrongPassword!", newPassword: "NewPassword123!" }
    });
    assert.equal(badPw.status, 401);

    const goodPw = await apiJson(ctx.baseUrl, "/api/profile/password", {
      method: "POST",
      token: pat1Token,
      body: { currentPassword: "Password123!", newPassword: "NewPassword123!" }
    });
    assert.equal(goodPw.status, 200);

    // 3. Draft Assessment CRUD + Strict Ownership
    const draftCreate = await apiJson(ctx.baseUrl, "/api/drafts", {
      method: "POST",
      token: pat1Token,
      body: { title: "Morning migraine draft", sources: [{ kind: "Text", text: "Mild headache" }], doctorId: doc1Id }
    });
    assert.equal(draftCreate.status, 201);
    const draftId = draftCreate.data.draft.id;

    // Pat2 cannot edit or delete Pat1's draft
    const pat2DraftSteal = await apiJson(ctx.baseUrl, `/api/drafts/${draftId}`, {
      method: "DELETE",
      token: pat2Token
    });
    assert.equal(pat2DraftSteal.status, 403);

    const draftUpdate = await apiJson(ctx.baseUrl, `/api/drafts/${draftId}`, {
      method: "PUT",
      token: pat1Token,
      body: { title: "Updated migraine draft", sources: [{ kind: "Text", text: "Throbbing headache and light sensitivity" }] }
    });
    assert.equal(draftUpdate.status, 200);
    assert.equal(draftUpdate.data.draft.title, "Updated migraine draft");

    // 4. Submit Case 1 (promote draft) & Case 2 (unreviewed soft-delete test)
    const case1Res = await apiJson(ctx.baseUrl, "/api/cases", {
      method: "POST",
      token: pat1Token,
      body: {
        title: "Case 1 - Persistent Migraine",
        draftId,
        doctorId: doc1Id,
        sources: [{ kind: "Text", text: "Severe throbbing headache and photophobia with nausea." }]
      }
    });
    assert.equal(case1Res.status, 201);
    const case1Id = case1Res.data.id;

    // Draft should have been auto-removed on submission
    const draftsAfter = await apiJson(ctx.baseUrl, "/api/drafts", { token: pat1Token });
    assert.equal(draftsAfter.data.drafts.length, 0);

    // Case 2: unreviewed case -> edit non-clinical metadata & soft-delete
    const case2Res = await apiJson(ctx.baseUrl, "/api/cases", {
      method: "POST",
      token: pat1Token,
      body: {
        title: "Case 2 - Draft typo",
        doctorId: doc1Id,
        sources: [{ kind: "Text", text: "Mild cough and sneezing." }]
      }
    });
    const case2Id = case2Res.data.id;

    const editMeta = await apiJson(ctx.baseUrl, `/api/cases/${case2Id}`, {
      method: "PATCH",
      token: pat1Token,
      body: { title: "Case 2 - Corrected Metadata Title", notes: "Callback after 5pm" }
    });
    assert.equal(editMeta.status, 200);
    assert.equal(editMeta.data.title, "Case 2 - Corrected Metadata Title");
    assert.equal(editMeta.data.notes, "Callback after 5pm");

    // Soft-delete unreviewed Case 2
    const delCase2 = await apiJson(ctx.baseUrl, `/api/cases/${case2Id}`, {
      method: "DELETE",
      token: pat1Token,
      body: { reason: "Duplicate submission" }
    });
    assert.equal(delCase2.status, 200);
    assert.equal(delCase2.data.softDeleted, true);

    const getDeleted = await apiJson(ctx.baseUrl, `/api/cases/${case2Id}`, { token: pat1Token });
    assert.equal(getDeleted.status, 404);

    // 5. Follow-up Answer + Edit Answer before Final Review
    const case1Full = await apiJson(ctx.baseUrl, `/api/cases/${case1Id}`, { token: pat1Token });
    const q1 = case1Full.data.followUpQuestions[0];
    assert.ok(q1);
    const fuAdd = await apiJson(ctx.baseUrl, `/api/cases/${case1Id}/follow-up`, {
      method: "POST",
      token: pat1Token,
      body: { answers: [{ questionId: q1.id, answerText: "No fever reported." }] }
    });
    assert.equal(fuAdd.status, 200);
    const ansId = fuAdd.data.followUpQuestions.find(q => q.id === q1.id).answers[0].id;

    const fuEdit = await apiJson(ctx.baseUrl, `/api/cases/${case1Id}/follow-up/${ansId}`, {
      method: "PATCH",
      token: pat1Token,
      body: { answerText: "Mild nausea and vomiting too, no fever." }
    });
    assert.equal(fuEdit.status, 200);
    assert.match(fuEdit.data.followUpQuestions.find(q => q.id === q1.id).answers[0].answer_text, /vomiting/i);

    // 6. Doctor Review & Correction Audit + Retention Protection
    const rev1 = await apiJson(ctx.baseUrl, `/api/doctor/cases/${case1Id}/review`, {
      method: "POST",
      token: doc1Token,
      body: {
        aiStatus: "approved",
        clinicalObservations: "Photophobia confirmed.",
        recommendations: "Neurology outpatient follow-up.",
        submitFinalReport: true
      }
    });
    assert.equal(rev1.status, 200);
    assert.equal(rev1.data.status, "reviewed");

    // Attempt to delete reviewed Case 1 -> must NOT destroy clinical record; triggers deletion request!
    const reqDelCase1 = await apiJson(ctx.baseUrl, `/api/cases/${case1Id}`, {
      method: "DELETE",
      token: pat1Token,
      body: { reason: "No longer needed" }
    });
    assert.equal(reqDelCase1.status, 200);
    assert.equal(reqDelCase1.data.softDeleted, false);
    assert.equal(reqDelCase1.data.deletionRequested, true);
    assert.ok(reqDelCase1.data.caseRecord.auditTrail.some(a => a.action === "case.deletion_request"));

    // 7. Doctor Assignment Reassignment & Removal (never deletes patient history) + RBAC
    // Unrelated Doctor 2 cannot reassign Doctor 1's case
    const unauthReassign = await apiJson(ctx.baseUrl, `/api/doctor/cases/${case1Id}/assignment`, {
      method: "PATCH",
      token: doc2Token,
      body: { action: "reassign", newDoctorId: doc2Id }
    });
    assert.equal(unauthReassign.status, 403);

    // Doctor 1 reassigns Case 1 to Doctor 2
    const reassignRes = await apiJson(ctx.baseUrl, `/api/doctor/cases/${case1Id}/assignment`, {
      method: "PATCH",
      token: doc1Token,
      body: { action: "reassign", newDoctorId: doc2Id }
    });
    assert.equal(reassignRes.status, 200);
    assert.equal(reassignRes.data.reassigned, true);

    // Doctor 1 no longer accesses reassigned Case 1; Doctor 2 now accesses Case 1
    const doc1AfterReassign = await apiJson(ctx.baseUrl, `/api/cases/${case1Id}`, { token: doc1Token });
    assert.equal(doc1AfterReassign.status, 403);
    const doc2Access = await apiJson(ctx.baseUrl, `/api/cases/${case1Id}`, { token: doc2Token });
    assert.equal(doc2Access.status, 200);

    // Doctor 2 removes their assignment -> Patient record still intact for Pat1!
    const removeAssign = await apiJson(ctx.baseUrl, `/api/doctor/cases/${case1Id}/assignment`, {
      method: "DELETE",
      token: doc2Token
    });
    assert.equal(removeAssign.status, 200);
    assert.equal(removeAssign.data.removed, true);

    const pat1StillHasRecord = await apiJson(ctx.baseUrl, `/api/cases/${case1Id}`, { token: pat1Token });
    assert.equal(pat1StillHasRecord.status, 200);
    assert.equal(pat1StillHasRecord.data.assigned_doctor_id, null);

    // 8. Notification Delete & Clear All + Unauthorized Isolation
    const notifsRes = await apiJson(ctx.baseUrl, "/api/notifications", { token: pat1Token });
    assert.equal(notifsRes.status, 200);
    assert.ok(notifsRes.data.notifications.length >= 2);
    const n1Id = notifsRes.data.notifications[0].id;

    // Pat2 cannot delete Pat1's notification
    const pat2DelNotif = await apiJson(ctx.baseUrl, `/api/notifications/${n1Id}`, {
      method: "DELETE",
      token: pat2Token
    });
    assert.equal(pat2DelNotif.status, 404);

    const delN1 = await apiJson(ctx.baseUrl, `/api/notifications/${n1Id}`, {
      method: "DELETE",
      token: pat1Token
    });
    assert.equal(delN1.status, 200);

    const clearAll = await apiJson(ctx.baseUrl, "/api/notifications", {
      method: "DELETE",
      token: pat1Token
    });
    assert.equal(clearAll.status, 200);

    const notifsEmpty = await apiJson(ctx.baseUrl, "/api/notifications", { token: pat1Token });
    assert.equal(notifsEmpty.data.notifications.length, 0);

    // 9. Patient Account Deletion (retention + blocks future login)
    const delPat = await apiJson(ctx.baseUrl, "/api/profile", {
      method: "DELETE",
      token: pat1Token,
      body: { password: "NewPassword123!" }
    });
    assert.equal(delPat.status, 200);
    assert.equal(delPat.data.deleted, true);
    assert.ok(delPat.data.retainedCases >= 1);

    const loginAfterDel = await apiJson(ctx.baseUrl, "/api/auth/login", {
      method: "POST",
      body: { role: "patient", email: "neha@test.local", password: "NewPassword123!" }
    });
    assert.equal(loginAfterDel.status, 401);
  } finally {
    await ctx.cleanup();
  }
});
