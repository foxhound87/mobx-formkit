# Add, Delete & Move

Dynamic field manipulation methods for array and nested fields.

---

## add()

Add a new field or nested field entry. Available on **Form** and **Field** instances that contain array fields.

### Empty add (auto-increment key)

If the field struct defines an **Array of Fields** (`[]`), calling `add()` without arguments creates a new empty field with an auto-incremented numeric key:

```javascript
form.$('hobbies').add();
```

### Simple arrays (no nested fields)

Use the `{ value: ... }` wrapper to set the value directly:

```javascript
form.$('hobbies').add({ value: 'soccer' });
form.$('hobbies').add({ value: 'tennis' });
```

When the field already holds an array value, the new item is **appended** to it:

```javascript
const form = new Form({ fields: ['hobbies'], values: { hobbies: ['Golf'] } });

form.$('hobbies').add({ value: 'Tennis' });
form.$('hobbies').value; // ['Golf', 'Tennis']
```

### Nested arrays (fields with sub-fields)

Pass the field values directly — no `value` wrapper needed:

```javascript
form.$('members').add({ firstname: 'John', lastname: 'Doe' });
```

The keys of the object are matched against the sub-fields declared in the struct, so the new entry gets an auto-incremented key and the given values:

```javascript
// struct: ['items[].name', 'items[].qty']
form.$('items').add({ name: 'New', qty: 1 });
// → { items: [ ..., { name: 'New', qty: 1 } ] }
```

::: tip `name` and `key` are reserved
`name` is ambiguous: it is treated as a **value** only when the container declares a sub-field called `name` (like `items[].name` above), otherwise it is used as the **key** of the new field. Use `key` to set the key explicitly:

```javascript
form.$('items').add({ key: 'custom', name: 'New' });
// → the entry is stored under the 'custom' key, with name = 'New'
```
:::

### Add multiple entries at once

Pass an array of objects:

```javascript
form.$('members').add([
  { firstname: 'Alice', lastname: 'Wonder' },
  { firstname: 'Bob', lastname: 'Marley' },
]);
```

### Named (non-incremental) field

Provide a custom `key` to create a named field instead of an incremental index:

```javascript
form.$('hobbies').add({
  key: 'favorite',
  value: 'soccer',
});
```

> These are not Event Handlers. If you need `onAdd(e)` with hook execution, see the [Event Handlers](../events/event-handlers#onadde--ondele) section.

---

## del()

Delete a field or nested field by key or path.

```javascript
form.del('hobbies[1]');
form.$('hobbies').del(1); // same as above

// Delete deep nested fields
form.$('member').del('hobbies[3]');
form.$('member.hobbies').del(3); // same as above
```

> `del()` is a programmatic action that does **not** trigger Event Handlers. Use `onDel(e)` if you need hook execution.

With the `softDelete` option enabled the field is only flagged as deleted (`deleted === true`): the field and the form are flagged as dirty (`isDirty`), so the deletion is tracked by the form state.

### Soft delete

With `softDelete` the field stays in the form and `del()` flags it instead of removing it. Soft-deleted fields are left out of `values()`, skipped by validation, with the fields nested in them (unless `validateDeletedFields` is on), and still counted by `size`, `each()`, `map()` and `reduce()` — skip them with the `deleted` prop. A soft `del()` also clears the errors the field was showing.

The flag holds only while the field keeps the values it had when it was deleted: writing other data into it, by any method (`update()`, `set()`, `.value =`, a nested field), makes it live again. After a soft delete, a reload that puts a different record at the same index does not inherit the flag. **Code that writes to every row** (a currency or total recalculation, a reorder) should skip the deleted ones with `row.deleted`, or they are sent as live rows again.

```javascript
new Form({ struct: ['rows[].id', 'rows[].name'], values, options: {
  softDelete: true,
} });

form.$('rows').del(1);
form.values().rows; // the deleted row is left out
form.$('rows').size; // the row is still there
```

`softDelete` also accepts a function of the field, so `del()` decides per row — flag persisted rows, remove rows the server never had:

```javascript
const form = new Form({ struct: ['rows[].id', 'rows[].name'], values, options: {
  rows: {
    softDelete: (row) => !!row.$('id').value,
    outputDeletedFields: (row) => ({ id: row.$('id').value, _destroy: true }),
  },
} });
```

The options are read from the field, then from its container, then from the form, so an option set on the array field applies to its rows wherever the call is made from. Set the per-array options in the field definition (`options` of the setup, as above), or put them flat in the form options (`{ options: { softDelete, outputDeletedFields } }`) when the form has a single array.

#### Sending deleted rows to the API

`outputDeletedFields` (default `false`) is a function run by `values()` on the soft-deleted fields only. Its return value takes the place of the field: return `undefined` to leave it out. This sends nested rows deleted by a flag (e.g. Rails `{ id, _destroy: true }`) without side arrays or hidden fields.

The container `value` always leaves soft-deleted fields out: use `form.values()` (or the field's `values()`) to get the output.

#### undelete()

`undelete()` clears the flag set by `del()`, with the same paths:

```javascript
form.$('rows').del(1);
form.$('rows').undelete(1);
form.values().rows; // the row is back

form.undelete('rows[1]'); // same as above
```

The undeleted field is validated as a changed one (`validateOnChange`, `validateOnChangeAfterInitialBlur`, `validateOnChangeAfterSubmit`). Like `del()`, it throws for a missing key unless `strictDelete` is off.

`reset()` undeletes the soft-deleted fields, `restore()` undeletes the fields deleted after `commit()` (keeping the others deleted) and `markPristine()` removes them.

---

## move()

Move an array field item from one index to another. Available on **Form** and **Field** instances with array fields.

```javascript
form.move(fromIndex, toIndex);
form.$('hobbies').move(fromIndex, toIndex);
```

| Param | Type | Description |
|-------|------|-------------|
| `fromIndex` | number | Current index of the item to move |
| `toIndex` | number | Target index to place the item |

**Behavior:**
- No-op if `fromIndex === toIndex` or either index is out of bounds
- All field references, values, and validation state are preserved
- The change is fully tracked by MobX — observers re-render automatically
- The field and the form are flagged as changed (`isDirty` / `isPristine`)

Internally, `move()` delegates to [ArrayMap](../advanced/array-map.md).

### Example with up/down buttons

```javascript
function handleMoveUp(index) {
  if (index > 0) form.$('hobbies').move(index, index - 1);
}

function handleMoveDown(index) {
  if (index < form.$('hobbies').size - 1)
    form.$('hobbies').move(index, index + 1);
}
```

### Example with drag-and-drop

```javascript
function handleDragEnd(event) {
  const { active, over } = event;
  if (active.id !== over.id) {
    form.$('products').move(
      items.findIndex((f) => f.key === active.id),
      items.findIndex((f) => f.key === over.id)
    );
  }
}
```

> `move()` is a pure action (no hooks involved). For the full sortable demo, see [Sortable Arrays](../advanced/sortable.md).
