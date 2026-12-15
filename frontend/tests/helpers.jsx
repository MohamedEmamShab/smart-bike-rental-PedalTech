import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError } from 'axios';
import api from '../src/api/client.js';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { AppRoutes } from '../src/App.jsx';

// An unsigned JWT. The frontend only reads the payload; the API is what checks signatures.
export function makeToken({ sub = 1, role = 'rider', expiresIn = 3600 } = {}) {
  const part = (value) => btoa(JSON.stringify(value)).replaceAll('=', '');
  const exp = Math.floor(Date.now() / 1000) + expiresIn;
  return `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub, role, exp })}.signature`;
}

// Replaces the network: answer(config) returns [status, body]. Returns the list of requests sent.
export function mockApi(answer) {
  const requests = [];
  api.defaults.adapter = async (config) => {
    requests.push(config);
    const [status, data] = await answer(config);
    const response = { status, data, config, headers: {}, statusText: '' };
    if (status < 400) return response;
    throw new AxiosError(`Status ${status}`, AxiosError.ERR_BAD_REQUEST, config, null, response);
  };
  return requests;
}

export function renderApp(path) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}
