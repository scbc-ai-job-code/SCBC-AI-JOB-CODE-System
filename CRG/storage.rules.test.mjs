import test, { after, before, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'crg-rules-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') }
  });
});

after(async () => env.cleanup());

const as = (uid) => env.authenticatedContext(uid);
const fileData = new Uint8Array([1, 2, 3]);
const fileMetadata = { contentType: 'application/pdf' };

beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();

  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();

    await setDoc(doc(db, 'users/s1'), { role: 'staff' });
    await setDoc(doc(db, 'users/s2'), { role: 'staff' });
    await setDoc(doc(db, 'users/a1'), { role: 'admin' });

    await setDoc(doc(db, 'crg_applications/app1'), {
      createdBy: 's1',
      status: 'Draft'
    });
  });
});

test('unauthenticated users cannot upload or read files', async () => {
  const storage = env.unauthenticatedContext().storage();
  const file = ref(storage, 'crg/app1/nicPassport/test.pdf');

  await assertFails(uploadBytes(file, fileData, fileMetadata));
  await assertFails(getBytes(file));
});

test('staff can upload and read files in their own Draft application', async () => {
  const storage = as('s1').storage();
  const file = ref(storage, 'crg/app1/nicPassport/test.pdf');

  await assertSucceeds(uploadBytes(file, fileData, fileMetadata));
  await assertSucceeds(getBytes(file));
});

test('staff cannot access another staff member application files', async () => {
  const ownerStorage = as('s1').storage();
  const otherStorage = as('s2').storage();
  const ownerFile = ref(ownerStorage, 'crg/app1/nicPassport/test.pdf');
  const otherFile = ref(otherStorage, 'crg/app1/nicPassport/test.pdf');

  await assertSucceeds(uploadBytes(ownerFile, fileData, fileMetadata));
  await assertFails(getBytes(otherFile));
  await assertFails(uploadBytes(otherFile, fileData, fileMetadata));
  await assertFails(deleteObject(otherFile));
});

test('admin can read files but cannot upload or delete them', async () => {
  const staffStorage = as('s1').storage();
  const adminStorage = as('a1').storage();

  const staffFile = ref(staffStorage, 'crg/app1/nicPassport/test.pdf');
  const adminFile = ref(adminStorage, 'crg/app1/nicPassport/test.pdf');

  await assertSucceeds(uploadBytes(staffFile, fileData, fileMetadata));
  await assertSucceeds(getBytes(adminFile));
  await assertFails(uploadBytes(
    ref(adminStorage, 'crg/app1/nicPassport/admin.pdf'),
    fileData,
    fileMetadata
  ));
  await assertFails(deleteObject(adminFile));
});

test('staff cannot upload or delete files when application is not editable', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'crg_applications/app1'), {
      createdBy: 's1',
      status: 'Pending Verification'
    });
  });

  const storage = as('s1').storage();
  const file = ref(storage, 'crg/app1/nicPassport/test.pdf');

  await assertFails(uploadBytes(file, fileData, fileMetadata));
  await assertFails(deleteObject(file));
});

test('staff cannot upload unsupported file types', async () => {
  const storage = as('s1').storage();
  const file = ref(storage, 'crg/app1/nicPassport/test.exe');

  await assertFails(uploadBytes(file, fileData, {
    contentType: 'application/x-msdownload'
  }));
});

test('staff cannot upload files larger than 10 MB', async () => {
  const storage = as('s1').storage();
  const file = ref(storage, 'crg/app1/nicPassport/large.pdf');
  const largeFile = new Uint8Array(10 * 1024 * 1024 + 1);

  await assertFails(uploadBytes(file, largeFile, fileMetadata));
});

test('staff cannot upload files using an unsupported document folder', async () => {
  const storage = as('s1').storage();
  const file = ref(storage, 'crg/app1/unknownDocument/test.pdf');

  await assertFails(uploadBytes(file, fileData, fileMetadata));
});

test('staff can upload files when application requires correction', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'crg_applications/app1'), {
      createdBy: 's1',
      status: 'Correction Required'
    });
  });

  const storage = as('s1').storage();
  const file = ref(storage, 'crg/app1/form5/correction.pdf');

  await assertSucceeds(uploadBytes(file, fileData, fileMetadata));
});

test('staff can delete their own file while application is Draft', async () => {
  const storage = as('s1').storage();
  const file = ref(storage, 'crg/app1/nicPassport/delete-test.pdf');

  await assertSucceeds(uploadBytes(file, fileData, fileMetadata));
  await assertSucceeds(deleteObject(file));
});

test('staff can upload a file of exactly 10 MB', async () => {
  const storage = as('s1').storage();
  const file = ref(storage, 'crg/app1/nicPassport/exact-10mb.pdf');
  const exactFile = new Uint8Array(10 * 1024 * 1024);

  await assertSucceeds(uploadBytes(file, exactFile, fileMetadata));
});

