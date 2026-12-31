import { connectLambda } from '@netlify/blobs';
import type { Handler } from '@netlify/functions';
import { createBlobFamilyStore } from '../lib/blobStore';
import { handleFamilyApi } from '../lib/familyApi';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
};

export const handler: Handler = async (event) => {
  connectLambda(event as unknown as Parameters<typeof connectLambda>[0]);
  const path = event.path.replace(/^\/\.netlify\/functions\/api/, '/api') || '/api';
  let body: unknown = null;
  if (event.body) {
    try {
      body = JSON.parse(event.body);
    } catch {
      return {
        statusCode: 400,
        headers: { ...CORS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Invalid JSON' }),
      };
    }
  }

  const result = await handleFamilyApi(
    {
      method: event.httpMethod,
      path,
      headers: event.headers,
      body,
    },
    createBlobFamilyStore(),
  );

  return {
    statusCode: result.status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
    body: result.status === 204 ? '' : JSON.stringify(result.body),
  };
};
