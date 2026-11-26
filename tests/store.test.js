import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterChanged, logout, observer, store } from '../src/store.js';

test('dispatch changes state and a subscribed observer receives notifications', () => {
  const previous = store.getState();
  const count = observer.getSnapshot().count;
  store.dispatch(filterChanged('active'));
  assert.equal(store.getState().tasks.filter, 'active');
  assert.equal(previous.tasks.filter, 'all');
  assert.equal(observer.getSnapshot().count, count + 1);
  assert.equal(observer.getSnapshot().events[0].type, 'tasks/filterChanged');
});
test('unsubscribe pauses the observer without stopping Redux updates; resubscribe resumes it', () => {
  observer.toggle();
  const count = observer.getSnapshot().count;
  store.dispatch(filterChanged('completed'));
  assert.equal(store.getState().tasks.filter, 'completed');
  assert.equal(observer.getSnapshot().count, count);
  observer.toggle();
  store.dispatch(logout());
  assert.equal(observer.getSnapshot().count, count + 1);
  assert.equal(store.getState().auth.token, null);
  assert.equal(store.getState().tasks.filter, 'all');
});
