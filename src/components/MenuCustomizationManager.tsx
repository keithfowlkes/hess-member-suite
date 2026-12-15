import { useEffect, useMemo, useState } from 'react';
import { DndContext, DragEndEvent, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, GripVertical, Loader2, RotateCcw, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useSystemSettings, useUpdateSystemSetting } from '@/hooks/useSystemSettings';
import { cn } from '@/lib/utils';
import {
  MAX_MENU_LABEL_LENGTH,
  MENU_CUSTOMIZATION_KEY,
  MENU_DEFAULTS,
  applyMenuCustomization,
  buildMenuSettings,
  parseMenuCustomization,
  type MenuCustomization,
  type MenuKind,
} from '@/lib/menuCustomization';

interface Row { id: string; label: string }

const MENU_TITLES: Record<MenuKind, { title: string; description: string }> = {
  admin: { title: 'Admin menu', description: 'The Admin Panel menu administrators see in Admin View.' },
  member: { title: 'Member menu', description: 'The Member Portal menu every signed-in member sees.' },
};

const rowsFor = (kind: MenuKind, saved: MenuCustomization): Row[] =>
  applyMenuCustomization(MENU_DEFAULTS[kind], saved[kind]).map((item) => ({ id: item.id, label: item.title }));

function SortableRow({
  kind, row, index, count, onRename, onMove,
}: {
  kind: MenuKind; row: Row; index: number; count: number;
  onRename: (label: string) => void; onMove: (direction: -1 | 1) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id });
  const definition = MENU_DEFAULTS[kind].find((item) => item.id === row.id)!;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-center gap-2 rounded-md border border-border bg-card p-2',
        isDragging && 'relative z-10 shadow-lg ring-2 ring-primary',
      )}
    >
      <button
        type="button"
        aria-label={`Drag to reorder ${definition.title}`}
        className="flex cursor-grab touch-none items-center px-1 text-muted-foreground hover:text-foreground active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-5 w-5" />
      </button>
      <div className="min-w-0 flex-1">
        <Input
          aria-label={`Name for ${definition.title}`}
          value={row.label}
          maxLength={MAX_MENU_LABEL_LENGTH}
          placeholder={definition.title}
          onChange={(e) => onRename(e.target.value)}
        />
        <p className="mt-1 truncate text-xs text-muted-foreground">
          Original name: {definition.title}{definition.note ? ` · ${definition.note}` : ''}
        </p>
      </div>
      <div className="flex shrink-0 flex-col">
        <Button type="button" variant="ghost" size="icon" className="h-6 w-6" disabled={index === 0} aria-label={`Move ${definition.title} up`} onClick={() => onMove(-1)}>
          <ArrowUp className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="h-6 w-6" disabled={index === count - 1} aria-label={`Move ${definition.title} down`} onClick={() => onMove(1)}>
          <ArrowDown className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function MenuEditor({ kind, rows, onChange }: { kind: MenuKind; rows: Row[]; onChange: (rows: Row[]) => void }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = rows.findIndex((r) => r.id === active.id);
    const to = rows.findIndex((r) => r.id === over.id);
    if (from >= 0 && to >= 0) onChange(arrayMove(rows, from, to));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{MENU_TITLES[kind].title}</CardTitle>
        <CardDescription>{MENU_TITLES[kind].description}</CardDescription>
      </CardHeader>
      <CardContent>
        <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={handleDragEnd}>
          <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {rows.map((row, index) => (
                <SortableRow
                  key={row.id}
                  kind={kind}
                  row={row}
                  index={index}
                  count={rows.length}
                  onRename={(label) => onChange(rows.map((r) => (r.id === row.id ? { ...r, label } : r)))}
                  onMove={(direction) => onChange(arrayMove(rows, index, index + direction))}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </CardContent>
    </Card>
  );
}

/** System Settings → Menu Items: rename and reorder the admin and member side menus. */
export function MenuCustomizationManager() {
  const { data: settings, isLoading } = useSystemSettings();
  const update = useUpdateSystemSetting();
  const savedRaw = settings?.find((s) => s.setting_key === MENU_CUSTOMIZATION_KEY)?.setting_value ?? null;
  const saved = useMemo(() => parseMenuCustomization(savedRaw), [savedRaw]);

  const [adminRows, setAdminRows] = useState<Row[]>(() => rowsFor('admin', saved));
  const [memberRows, setMemberRows] = useState<Row[]>(() => rowsFor('member', saved));

  // Load what is saved; later edits stay until Save or Reset.
  useEffect(() => {
    setAdminRows(rowsFor('admin', saved));
    setMemberRows(rowsFor('member', saved));
  }, [saved]);

  const next = JSON.stringify({
    admin: buildMenuSettings('admin', adminRows),
    member: buildMenuSettings('member', memberRows),
  });
  const dirty =
    JSON.stringify({
      admin: buildMenuSettings('admin', rowsFor('admin', saved)),
      member: buildMenuSettings('member', rowsFor('member', saved)),
    }) !== next;

  const resetToOriginal = () => {
    const none = parseMenuCustomization(null);
    setAdminRows(rowsFor('admin', none));
    setMemberRows(rowsFor('member', none));
  };

  if (isLoading) return <div className="h-40 animate-pulse rounded-md bg-muted" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Menu Items</h2>
          <p className="mt-2 text-muted-foreground">
            Rename the side menu items and drag them into the order you want. Changes apply to everyone once saved;
            a name left blank goes back to its original.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={resetToOriginal} disabled={update.isPending}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Reset to original
          </Button>
          <Button
            onClick={() => update.mutate({
              settingKey: MENU_CUSTOMIZATION_KEY,
              settingValue: next,
              description: 'Admin-chosen names and order for the admin and member side menus',
            })}
            disabled={!dirty || update.isPending}
          >
            {update.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save menus
          </Button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <MenuEditor kind="admin" rows={adminRows} onChange={setAdminRows} />
        <MenuEditor kind="member" rows={memberRows} onChange={setMemberRows} />
      </div>
    </div>
  );
}
