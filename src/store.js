import { configureStore, createAsyncThunk, createSlice } from '@reduxjs/toolkit';

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function request(path, { token, ...options } = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new ApiError(data?.message || 'Request failed.', response.status);
  return data;
}

export const login = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
  try { return await request('/login', { method: 'POST', body: JSON.stringify(credentials) }); }
  catch (error) { return rejectWithValue(error.message); }
});

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, token: null, status: 'idle', error: null },
  reducers: {
    logout: state => { state.user = null; state.token = null; state.status = 'idle'; state.error = null; },
    sessionExpired: (state, action) => {
      state.user = null; state.token = null; state.status = 'idle'; state.error = action.payload;
    },
  },
  extraReducers: builder => builder
    .addCase(login.pending, state => { state.status = 'loading'; state.error = null; })
    .addCase(login.fulfilled, (state, action) => {
      state.user = action.payload.user; state.token = action.payload.token; state.status = 'succeeded';
    })
    .addCase(login.rejected, (state, action) => { state.status = 'failed'; state.error = action.payload || 'Sign in failed.'; }),
});
export const { logout, sessionExpired } = authSlice.actions;

// Network requests belong in thunks; reducers only calculate state.
export const syncTasks = createAsyncThunk('tasks/sync', async (operation, { getState, dispatch, rejectWithValue }) => {
  const token = getState().auth.token;
  try {
    if (operation.kind === 'add') await request('/tasks', { token, method: 'POST', body: JSON.stringify({ text: operation.text }) });
    if (operation.kind === 'toggle') await request(`/tasks/${operation.id}`, { token, method: 'PATCH', body: JSON.stringify({ completed: operation.completed }) });
    if (operation.kind === 'delete') await request(`/tasks/${operation.id}`, { token, method: 'DELETE' });
    return await request('/tasks', { token });
  } catch (error) {
    if (error.status === 401) dispatch(sessionExpired(error.message));
    return rejectWithValue(error.message);
  }
});

const tasksSlice = createSlice({
  name: 'tasks', initialState: { items: [], filter: 'all', status: 'idle', error: null },
  reducers: { filterChanged: (state, action) => { state.filter = action.payload; } },
  extraReducers: builder => builder
    .addCase(syncTasks.pending, state => { state.status = 'loading'; state.error = null; })
    .addCase(syncTasks.fulfilled, (state, action) => { state.items = action.payload; state.status = 'succeeded'; })
    .addCase(syncTasks.rejected, (state, action) => { state.status = 'failed'; state.error = action.payload || 'Request failed.'; })
    .addCase(logout, () => ({ items: [], filter: 'all', status: 'idle', error: null }))
    .addCase(sessionExpired, () => ({ items: [], filter: 'all', status: 'idle', error: null })),
});
export const { filterChanged } = tasksSlice.actions;

// Kept outside Redux so the observer never dispatches back into itself.
let latestAction = 'Store initialized';
const actionLabel = () => next => action => {
  latestAction = action.type;
  return next(action);
};
export const store = configureStore({
  reducer: { auth: authSlice.reducer, tasks: tasksSlice.reducer },
  middleware: getDefault => getDefault().concat(actionLabel),
});

const listeners = new Set();
let unsubscribeStore;
let snapshot = { active: true, count: 0, events: [] };
const notify = () => listeners.forEach(listener => listener());
function attachObserver() {
  // Explicit demonstration of Redux's Subscribe concept.
  unsubscribeStore = store.subscribe(() => {
    snapshot = {
      ...snapshot, count: snapshot.count + 1,
      events: [{ number: snapshot.count + 1, type: latestAction }, ...snapshot.events].slice(0, 8),
    };
    notify();
  });
}
attachObserver();
export const observer = {
  subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  getSnapshot: () => snapshot,
  toggle() {
    if (snapshot.active) unsubscribeStore(); else attachObserver();
    snapshot = { ...snapshot, active: !snapshot.active };
    notify();
  },
};
