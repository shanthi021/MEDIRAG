import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";
import { SPECIALIZATION_CATEGORIES, SPECIALIZATIONS_FLAT } from "../specializations.js";

function setupTempServer() {
  const dir = mkdtempSync(join(tmpdir(), "medrag-spec-test-"));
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

test("Specialization catalog defines all 4 categories and all 45 required medical specializations", () => {
  assert.deepEqual(
    SPECIALIZATION_CATEGORIES.map(c => c.label),
    ["PRIMARY CARE", "MEDICAL SPECIALTIES", "SURGICAL SPECIALTIES", "OTHER SPECIALTIES"]
  );
  assert.equal(SPECIALIZATIONS_FLAT.length, 45);
  const expectedSamples = [
    "General Physician",
    "Family Medicine Specialist",
    "Internal Medicine Specialist",
    "Preventive Medicine Specialist",
    "Geriatrician",
    "Cardiologist",
    "Neurologist",
    "Pulmonologist",
    "Gastroenterologist",
    "Nephrologist",
    "Endocrinologist",
    "Rheumatologist",
    "Hematologist",
    "Oncologist",
    "Infectious Disease Specialist",
    "Dermatologist",
    "Allergist / Immunologist",
    "General Surgeon",
    "Cardiothoracic Surgeon",
    "Neurosurgeon",
    "Orthopedic Surgeon",
    "Plastic Surgeon",
    "Vascular Surgeon",
    "Urologist",
    "ENT Surgeon",
    "Surgical Oncologist",
    "Pediatrician",
    "Neonatologist",
    "Gynecologist",
    "Obstetrician",
    "Psychiatrist",
    "Psychologist",
    "Ophthalmologist",
    "ENT Specialist",
    "Dentist",
    "Anesthesiologist",
    "Radiologist",
    "Pathologist",
    "Emergency Medicine Specialist",
    "Critical Care / Intensivist",
    "Pain Management Specialist",
    "Physical Medicine and Rehabilitation Specialist",
    "Sports Medicine Specialist",
    "Palliative Care Specialist",
    "Sleep Medicine Specialist"
  ];
  for (const name of expectedSamples) {
    assert.ok(SPECIALIZATIONS_FLAT.some(s => s.name === name), `Missing specialization: ${name}`);
  }
});

test("Doctor registration with specializations, validation, search/filter, intelligent assignment, and strict RBAC", async () => {
  const ctx = await setupTempServer();
  try {
    // 1. Catalog API + search
    const specList = await apiJson(ctx.baseUrl, "/api/specializations");
    assert.equal(specList.status, 200);
    assert.equal(specList.data.categories.length, 4);
    assert.equal(specList.data.specializations.length, 45);

    const neuroSearch = await apiJson(ctx.baseUrl, "/api/specializations?q=Neuro");
    assert.equal(neuroSearch.status, 200);
    assert.ok(neuroSearch.data.specializations.some(s => s.name === "Neurologist"));
    assert.ok(neuroSearch.data.specializations.some(s => s.name === "Neurosurgeon"));

    // 2. Complete-profile validation rejects missing qualification / registration / availability
    const badDoc = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "doctor",
        fullName: "Dr. Incomplete",
        email: "incomplete@test.local",
        password: "Password123!",
        requireCompleteProfile: true,
        profile: { primarySpecialization: "Cardiologist" }
      }
    });
    assert.equal(badDoc.status, 400);

    // 3. Register doctors across distinct categories & additional specializations
    const cardioRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "doctor",
        fullName: "Dr. Meera Iyer",
        email: "meera@test.local",
        password: "Password123!",
        requireCompleteProfile: true,
        profile: {
          primarySpecialization: "Cardiologist",
          additionalSpecializations: ["Internal Medicine Specialist", "Emergency Medicine Specialist"],
          qualification: "DM (Cardiology), MD, MBBS",
          registrationNumber: "NMC-CAR-8821",
          yearsExperience: 12,
          hospital: "Apollo Heart Institute",
          consultationAvailability: "Mon-Sat, 09:00-17:00"
        }
      }
    });
    assert.equal(cardioRes.status, 201);
    assert.equal(cardioRes.data.user.profile.primarySpecialization, "Cardiologist");
    assert.deepEqual(cardioRes.data.user.profile.additionalSpecializations, [
      "Internal Medicine Specialist",
      "Emergency Medicine Specialist"
    ]);
    assert.equal(cardioRes.data.user.profile.yearsExperience, 12);
    const cardioId = cardioRes.data.user.doctorId;
    const cardioToken = cardioRes.data.token;

    const orthoRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "doctor",
        fullName: "Dr. Karthik Varma",
        email: "karthik@test.local",
        password: "Password123!",
        requireCompleteProfile: true,
        profile: {
          primarySpecialization: "Orthopedic Surgeon",
          additionalSpecializations: ["Sports Medicine Specialist"],
          qualification: "MS (Orthopedics), MBBS",
          registrationNumber: "NMC-ORT-4412",
          yearsExperience: 9,
          hospital: "KIMS Surgical Center",
          consultationAvailability: "Tue-Sun, 10:00-18:00"
        }
      }
    });
    assert.equal(orthoRes.status, 201);
    const orthoId = orthoRes.data.user.doctorId;
    const orthoToken = orthoRes.data.token;

    const neuroRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "doctor",
        fullName: "Dr. Priya Menon",
        email: "priya@test.local",
        password: "Password123!",
        requireCompleteProfile: true,
        profile: {
          primarySpecialization: "Neurologist",
          additionalSpecializations: ["Pain Management Specialist"],
          qualification: "DM (Neurology), MD",
          registrationNumber: "NMC-NEU-7719",
          yearsExperience: 15,
          hospital: "NIMS Neuro Care",
          consultationAvailability: "Mon-Fri, 08:30-16:00"
        }
      }
    });
    assert.equal(neuroRes.status, 201);
    const neuroId = neuroRes.data.user.doctorId;
    const neuroToken = neuroRes.data.token;

    // Verify normalized rows stored in SQLite doctor_specializations table
    const docSpecRows = ctx.store.db.prepare("SELECT * FROM doctor_specializations WHERE doctor_id = ?").all(cardioId);
    assert.equal(docSpecRows.length, 3);
    assert.equal(docSpecRows.find(r => r.is_primary === 1).specialization_name, "Cardiologist");

    // 4. Filter doctors by specialization and category
    const filterOrtho = await apiJson(ctx.baseUrl, "/api/doctors?specialty=Orthopedic%20Surgeon");
    assert.equal(filterOrtho.status, 200);
    assert.equal(filterOrtho.data.doctors.length, 1);
    assert.equal(filterOrtho.data.doctors[0].full_name, "Dr. Karthik Varma");

    const filterEmergency = await apiJson(ctx.baseUrl, "/api/doctors?specialty=Emergency%20Medicine%20Specialist");
    assert.equal(filterEmergency.status, 200);
    assert.ok(filterEmergency.data.doctors.some(d => d.id === cardioId));

    const filterSurgicalCat = await apiJson(ctx.baseUrl, "/api/doctors?category=SURGICAL%20SPECIALTIES");
    assert.equal(filterSurgicalCat.status, 200);
    assert.ok(filterSurgicalCat.data.doctors.some(d => d.id === orthoId));
    assert.ok(!filterSurgicalCat.data.doctors.some(d => d.id === cardioId));

    // 5. Register patient and submit neurological case without pre-assigning specialist
    const patRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "patient",
        fullName: "Arjun Rao",
        email: "arjun.spec@test.local",
        password: "Password123!"
      }
    });
    assert.equal(patRes.status, 201);
    const patToken = patRes.data.token;

    const migCase = await apiJson(ctx.baseUrl, "/api/cases", {
      method: "POST",
      token: patToken,
      body: {
        title: "Severe throbbing headache & photophobia",
        sources: [{ kind: "Text", text: "Severe throbbing headache with nausea and sensitivity to light since morning." }]
      }
    });
    assert.equal(migCase.status, 201);
    assert.equal(migCase.data.result.recommendedSpecialty.primarySpecialization, "Neurologist");
    assert.equal(migCase.data.result.recommendedSpecialty.isConfirmedDiagnosis, false);
    const migCaseId = migCase.data.id;

    // Also test a respiratory/asthma submission recommending Pulmonologist
    const asthmaCase = await apiJson(ctx.baseUrl, "/api/cases", {
      method: "POST",
      token: patToken,
      body: {
        title: "Night wheezing episode",
        sources: [{ kind: "Text", text: "Experiencing wheezing, chest tightness, and shortness of breath." }]
      }
    });
    assert.equal(asthmaCase.status, 201);
    assert.equal(asthmaCase.data.result.recommendedSpecialty.primarySpecialization, "Pulmonologist");

    // 6. Confirm intelligent case assignment to Neurologist (Dr. Priya Menon)
    const confirmAssign = await apiJson(ctx.baseUrl, "/api/patient/assign-doctor", {
      method: "POST",
      token: patToken,
      body: {
        doctorId: neuroId,
        caseId: migCaseId,
        assignmentMode: "suggested",
        specialization: "Neurologist"
      }
    });
    assert.equal(confirmAssign.status, 200);
    assert.equal(confirmAssign.data.assignment.specialty, "Neurologist");
    assert.equal(confirmAssign.data.assignment.assignmentMode, "suggested");

    // 7. RBAC: Assigned Neurologist can access migCaseId; unassigned Orthopedic Surgeon & Cardiologist receive 403!
    const neuroGet = await apiJson(ctx.baseUrl, `/api/cases/${migCaseId}`, { token: neuroToken });
    assert.equal(neuroGet.status, 200);
    assert.equal(neuroGet.data.case_specialization, "Neurologist");

    const orthoDenied = await apiJson(ctx.baseUrl, `/api/cases/${migCaseId}`, { token: orthoToken });
    assert.equal(orthoDenied.status, 403);

    const cardioDenied = await apiJson(ctx.baseUrl, `/api/cases/${migCaseId}`, { token: cardioToken });
    assert.equal(cardioDenied.status, 403);

    // 8. Doctor dashboard filters by specialization & review status
    const docDashAll = await apiJson(ctx.baseUrl, "/api/doctor/dashboard?specialty=Neurologist&status=submitted", {
      token: neuroToken
    });
    assert.equal(docDashAll.status, 200);
    assert.ok(docDashAll.data.allCases.some(c => c.id === migCaseId));

    const docDashWrongSpec = await apiJson(ctx.baseUrl, "/api/doctor/dashboard?specialty=Cardiologist", {
      token: neuroToken
    });
    assert.equal(docDashWrongSpec.status, 200);
    assert.equal(docDashWrongSpec.data.allCases.length, 0);

    // Doctor adds clinical observations & submits final report
    const docReview = await apiJson(ctx.baseUrl, `/api/doctor/cases/${migCaseId}/review`, {
      method: "POST",
      token: neuroToken,
      body: {
        aiStatus: "approved",
        clinicalObservations: "Photophobia and unilateral throbbing features noted; no focal deficit.",
        recommendations: "Maintain headache diary and schedule neurological follow-up.",
        submitFinalReport: true
      }
    });
    assert.equal(docReview.status, 200);
    assert.equal(docReview.data.status, "reviewed");

    // Filtering by reviewed status now includes the reviewed migraine case
    const docDashReviewed = await apiJson(ctx.baseUrl, "/api/doctor/dashboard?status=reviewed", { token: neuroToken });
    assert.equal(docDashReviewed.status, 200);
    assert.ok(docDashReviewed.data.reviewedCases.some(c => c.id === migCaseId));
  } finally {
    await ctx.cleanup();
  }
});
