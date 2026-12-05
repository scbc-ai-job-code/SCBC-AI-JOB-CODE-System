// Run with the emulator:  firebase emulators:exec --only firestore,storage "node --test firestore.rules.test.mjs"
// Needs: npm i -D @firebase/rules-unit-testing firebase
import test, { after, before, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: "crg-rules-test",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
after(async () => env.cleanup());

const DOCS = Object.fromEntries(
  ["nicPassport", "form5", "form18", "form19", "aoa", "nameApproval"].map(
    (k) => [k, [{ name: "a.pdf", path: `p/${k}`, url: "u" }]],
  ),
);
const base = (extra = {}) => ({
  refNo: "CRG-2026-00001",
  status: "Draft",
  createdBy: "s1",
  createdByName: "S1",
  client: { name: "C" },
  company: { names: { primary: "X" } },
  members: [{ name: "m" }],
  directors: [{ name: "d" }],
  secretary: {},
  beneficialOwners: [{ name: "b" }],
  documents: DOCS,
  fees: { total: 0 },
  payment: { status: "Unpaid" },
  ...extra,
});
const stamp = (uid) => ({ updatedAt: serverTimestamp(), updatedBy: uid });
const as = (uid) => env.authenticatedContext(uid).firestore();

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/s1"), { role: "staff" });
    await setDoc(doc(db, "users/s2"), { role: "staff" });
    await setDoc(doc(db, "users/a1"), { role: "admin" });
  });
});
const seed = (status, extra = {}) =>
  env.withSecurityRulesDisabled((ctx) =>
    setDoc(
      doc(ctx.firestore(), "crg_applications/app1"),
      base({ status, ...extra }),
    ),
  );

test("unauthenticated users get nothing", async () => {
  await seed("Draft");
  await assertFails(
    getDoc(
      doc(env.unauthenticatedContext().firestore(), "crg_applications/app1"),
    ),
  );
});

test("staff read only their own; admin reads all", async () => {
  await seed("Draft");
  await assertSucceeds(getDoc(doc(as("s1"), "crg_applications/app1")));
  await assertFails(getDoc(doc(as("s2"), "crg_applications/app1")));
  await assertSucceeds(getDoc(doc(as("a1"), "crg_applications/app1")));
  await assertSucceeds(
    getDocs(
      query(
        collection(as("s1"), "crg_applications"),
        where("createdBy", "==", "s1"),
      ),
    ),
  );
  await assertFails(getDocs(collection(as("s1"), "crg_applications"))); // unfiltered list is refused for staff
});

test("staff can create a Draft in their own name; admin cannot create", async () => {
  const data = (uid) => ({
    refNo: "CRG-2026-00002",
    status: "Draft",
    createdBy: uid,
    createdByName: "x",
    createdAt: serverTimestamp(),
    ...stamp(uid),
    client: { name: "C" },
  });
  await assertSucceeds(
    setDoc(doc(as("s1"), "crg_applications/n1"), data("s1")),
  );
  await assertFails(setDoc(doc(as("s1"), "crg_applications/n2"), data("s2"))); // not in own name
  await assertFails(setDoc(doc(as("a1"), "crg_applications/n3"), data("a1"))); // admin cannot create
  await assertFails(
    setDoc(doc(as("s1"), "crg_applications/n4"), {
      ...data("s1"),
      status: "Completed",
    }),
  );
});

test("staff edit own Draft but not someone else's, and cannot touch admin fields", async () => {
  await seed("Draft");
  await assertSucceeds(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      client: { name: "New" },
      ...stamp("s1"),
    }),
  );
  await assertFails(
    updateDoc(doc(as("s2"), "crg_applications/app1"), {
      client: { name: "Hack" },
      ...stamp("s2"),
    }),
  );
  await assertFails(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      correctionRemarks: "x",
      ...stamp("s1"),
    }),
  );
  await assertFails(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      createdBy: "s2",
      ...stamp("s1"),
    }),
  );
});

test("staff cannot edit the form once it is Pending Verification", async () => {
  await seed("Pending Verification");
  await assertFails(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      client: { name: "New" },
      ...stamp("s1"),
    }),
  );
});

test("submit for verification needs the minimum data; incomplete is refused", async () => {
  await seed("Draft");
  await assertSucceeds(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      status: "Pending Verification",
      submittedAt: serverTimestamp(),
      ...stamp("s1"),
    }),
  );
  await seed("Draft", { documents: {} });
  await assertFails(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      status: "Pending Verification",
      submittedAt: serverTimestamp(),
      ...stamp("s1"),
    }),
  );
  await seed("Draft", { documents: { ...DOCS, aoa: [] } });
  await assertFails(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      status: "Pending Verification",
      submittedAt: serverTimestamp(),
      ...stamp("s1"),
    }),
  );
});

test("users cannot modify their own role and inactive users are blocked", async () => {
  await assertFails(updateDoc(doc(as("s1"), "users/s1"), { role: "admin" }));
  await env.withSecurityRulesDisabled((ctx) =>
    setDoc(doc(ctx.firestore(), "users/s1"), { role: "staff", active: false }),
  );
  await seed("Draft");
  await assertFails(getDoc(doc(as("s1"), "crg_applications/app1")));
});

test("admin: approve or return (remarks mandatory) only from Pending Verification", async () => {
  await seed("Pending Verification");
  const review = (status, remarks) => ({
    status,
    correctionRemarks: remarks,
    verifiedBy: "a1",
    verifiedByName: "A",
    verifiedAt: serverTimestamp(),
    ...stamp("a1"),
  });
  await assertFails(
    updateDoc(
      doc(as("a1"), "crg_applications/app1"),
      review("Correction Required", ""),
    ),
  );
  await assertFails(
    updateDoc(
      doc(as("s1"), "crg_applications/app1"),
      review("Ready for eROC Submission", ""),
    ),
  ); // staff cannot approve
  await assertFails(
    updateDoc(doc(as("a1"), "crg_applications/app1"), {
      ...review("Ready for eROC Submission", ""),
      client: { name: "edit" },
    }),
  ); // admin cannot edit data
  await assertSucceeds(
    updateDoc(
      doc(as("a1"), "crg_applications/app1"),
      review("Correction Required", "NIC unclear"),
    ),
  );
  await seed("Draft");
  await assertFails(
    updateDoc(
      doc(as("a1"), "crg_applications/app1"),
      review("Ready for eROC Submission", ""),
    ),
  ); // not pending
});

test("tracking: only the owner, only in order, only with the references", async () => {
  await seed("Ready for eROC Submission");
  await assertFails(
    updateDoc(doc(as("s2"), "crg_applications/app1"), {
      status: "Submitted to eROC",
      erocReferenceNo: "R",
      erocSubmittedDate: "2026-11-01",
      ...stamp("s2"),
    }),
  );
  await assertFails(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      status: "Submitted to eROC",
      erocReferenceNo: "",
      erocSubmittedDate: "2026-11-01",
      ...stamp("s1"),
    }),
  );
  await assertFails(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      status: "Completed",
      boReferenceNo: "B",
      boSubmittedDate: "2026-11-01",
      ...stamp("s1"),
    }),
  ); // skipping steps
  await assertSucceeds(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      status: "Submitted to eROC",
      erocReferenceNo: "R1",
      erocSubmittedDate: "2026-11-01",
      ...stamp("s1"),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      status: "Pending BO Submission",
      companyRegNo: "PB/1",
      ...stamp("s1"),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      status: "Completed",
      boReferenceNo: "B1",
      boSubmittedDate: "2026-11-02",
      ...stamp("s1"),
    }),
  );
  await assertFails(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      payment: { status: "Paid" },
      ...stamp("s1"),
    }),
  ); // Completed is final
});

test("payment: owner may update until Completed, others may not", async () => {
  await seed("Ready for eROC Submission");
  await assertSucceeds(
    updateDoc(doc(as("s1"), "crg_applications/app1"), {
      payment: { status: "Paid", date: "2026-11-01", receiptNo: "R1" },
      ...stamp("s1"),
    }),
  );
  await assertFails(
    updateDoc(doc(as("s2"), "crg_applications/app1"), {
      payment: { status: "Paid" },
      ...stamp("s2"),
    }),
  );
  await assertFails(
    updateDoc(doc(as("a1"), "crg_applications/app1"), {
      payment: { status: "Paid" },
      ...stamp("a1"),
    }),
  );
});

test("only the owner may delete, and only a Draft", async () => {
  await seed("Draft");
  await assertFails(deleteDoc(doc(as("s2"), "crg_applications/app1")));
  await assertFails(deleteDoc(doc(as("a1"), "crg_applications/app1")));
  await assertSucceeds(deleteDoc(doc(as("s1"), "crg_applications/app1")));
  await seed("Pending Verification");
  await assertFails(deleteDoc(doc(as("s1"), "crg_applications/app1")));
});

test("history is append-only and tied to the application owner / admin", async () => {
  await seed("Draft");

  const entry = (uid, role, from, to) => ({
    from,
    to,
    note: "",
    by: uid,
    byName: "x",
    byRole: role,
    at: serverTimestamp(),
  });

  // Standalone history creation must fail.
  await assertFails(
    setDoc(
      doc(as("s1"), "crg_applications/app1/history/standalone"),
      entry("s1", "staff", "Draft", "Pending Verification"),
    ),
  );

  const staffDb = as("s1");
  const staffBatch = writeBatch(staffDb);

  staffBatch.update(doc(staffDb, "crg_applications/app1"), {
    status: "Pending Verification",
    submittedAt: serverTimestamp(),
    ...stamp("s1"),
  });

  staffBatch.set(
    doc(staffDb, "crg_applications/app1/history/h1"),
    entry("s1", "staff", "Draft", "Pending Verification"),
  );

  await assertSucceeds(staffBatch.commit());

  const otherDb = as("s2");
  const otherBatch = writeBatch(otherDb);

  otherBatch.update(doc(otherDb, "crg_applications/app1"), {
    status: "Correction Required",
    ...stamp("s2"),
  });

  otherBatch.set(
    doc(otherDb, "crg_applications/app1/history/h2"),
    entry("s2", "staff", "Pending Verification", "Correction Required"),
  );

  await assertFails(otherBatch.commit());

  const forgedDb = as("s1");
  const forgedBatch = writeBatch(forgedDb);

  forgedBatch.update(doc(forgedDb, "crg_applications/app1"), {
    status: "Correction Required",
    ...stamp("s1"),
  });

  forgedBatch.set(
    doc(forgedDb, "crg_applications/app1/history/h3"),
    entry("s2", "staff", "Pending Verification", "Correction Required"),
  );

  await assertFails(forgedBatch.commit());

  const adminDb = as("a1");
  const adminBatch = writeBatch(adminDb);

  adminBatch.update(doc(adminDb, "crg_applications/app1"), {
    status: "Ready for eROC Submission",
    verifiedBy: "a1",
    verifiedByName: "Admin",
    verifiedAt: serverTimestamp(),
    ...stamp("a1"),
  });

  adminBatch.set(
    doc(adminDb, "crg_applications/app1/history/h4"),
    entry("a1", "admin", "Pending Verification", "Ready for eROC Submission"),
  );

  await assertSucceeds(adminBatch.commit());

  await assertFails(
    updateDoc(doc(as("s1"), "crg_applications/app1/history/h1"), {
      note: "edited",
    }),
  );

  await assertFails(
    deleteDoc(doc(as("a1"), "crg_applications/app1/history/h1")),
  );
});
test("counter can only be created at 1 or incremented by exactly 1", async () => {
  await assertSucceeds(
    setDoc(doc(as("s1"), "counters/crg_2026"), { value: 1 }),
  );
  await assertFails(setDoc(doc(as("s1"), "counters/crg_2026"), { value: 5 }));
  await assertSucceeds(
    setDoc(doc(as("s1"), "counters/crg_2026"), { value: 2 }),
  );
  await assertFails(setDoc(doc(as("a1"), "counters/crg_2027"), { value: 1 })); // admin does not create refs
});
