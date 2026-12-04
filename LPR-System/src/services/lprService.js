import { generateClientId, previewNextClientId } from '../utils/idGenerator';
import {
  createClient,
  deleteClient,
  getClient,
  getClients,
  updateClient,
} from './firestore';

export { createClient, deleteClient, generateClientId as generateNextClientId, previewNextClientId };

export const listClients = getClients;
export const getClientById = getClient;

export async function saveClientRecord(clientId, payload) {
  return updateClient(clientId, payload);
}

export { updateClient };

export function formatCurrency(amount, currency = 'LKR') {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(num);
}
