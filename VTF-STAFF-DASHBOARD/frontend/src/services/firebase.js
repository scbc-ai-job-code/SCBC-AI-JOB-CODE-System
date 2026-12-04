import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import { app } from '../firebase';

const env = import.meta.env;

export const functions = getFunctions(
  app,
  env.VITE_FUNCTIONS_REGION || 'us-central1'
);

if (env.VITE_USE_EMULATORS === 'true') {
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
}