import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { forkJoin } from 'rxjs';
import { errorMessage } from '../../../core/api-error';
import { PATH } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { Ui } from '../../../shared/ui.service';
import { GroupsApi, MenusApi } from '../security.api';
import { Group, MenuNode } from '../security.models';

/** Nœud + liste de tous ses descendants (précalculée une fois par chargement de l'arbre). */
interface Indexed {
  node: MenuNode;
  descendants: number[];
}

function sameSet(a: ReadonlySet<number>, b: ReadonlySet<number>): boolean {
  if (a.size !== b.size) {
    return false;
  }
  for (const v of a) {
    if (!b.has(v)) {
      return false;
    }
  }
  return true;
}

@Component({
  selector: 'app-habilitations',
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatListModule,
    MatProgressBarModule,
  ],
  templateUrl: './habilitations.html',
  styleUrl: './habilitations.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Habilitations {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly groupsApi = inject(GroupsApi);
  private readonly menusApi = inject(MenusApi);
  private readonly ui = inject(Ui);

  protected readonly groups = signal<Group[]>([]);
  protected readonly tree = signal<MenuNode[]>([]);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly checked = signal<ReadonlySet<number>>(new Set());
  private readonly saved = signal<ReadonlySet<number>>(new Set());
  protected readonly expanded = signal<ReadonlySet<number>>(new Set());
  protected readonly search = signal('');
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);

  protected readonly canManage = computed(() => this.auth.pathAllowed(PATH.accessMainManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(PATH.accessMainDelete));

  protected readonly nameCtrl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(255)],
  });
  private readonly nameValue = signal('');

  protected readonly selectedGroup = computed(
    () => this.groups().find((g) => g.id === this.selectedId()) ?? null,
  );

  private readonly index = computed(() => {
    const map = new Map<number, Indexed>();
    const walk = (n: MenuNode): number[] => {
      const desc: number[] = [];
      for (const c of n.children ?? []) {
        desc.push(c.id, ...walk(c));
      }
      map.set(n.id, { node: n, descendants: desc });
      return desc;
    };
    this.tree().forEach(walk);
    return map;
  });

  protected readonly allIds = computed(() => [...this.index().keys()]);

  /** Nœuds non cochés dont au moins un descendant l'est (état « partiel » visuel). */
  protected readonly partial = computed(() => {
    const checked = this.checked();
    const out = new Set<number>();
    for (const [id, { descendants }] of this.index()) {
      if (!checked.has(id) && descendants.some((d) => checked.has(d))) {
        out.add(id);
      }
    }
    return out;
  });

  protected readonly dirty = computed(() => !sameSet(this.checked(), this.saved()));
  protected readonly allChecked = computed(
    () => this.allIds().length > 0 && this.checked().size === this.allIds().length,
  );

  /** Arbre filtré par la recherche (les ancêtres des résultats sont conservés). */
  protected readonly visibleTree = computed(() => {
    const q = this.search().trim().toLowerCase();
    if (!q) {
      return this.tree();
    }
    const match = (n: MenuNode): boolean =>
      [n.name, n.description, n.pathCode].some((v) => v?.toLowerCase().includes(q));
    const filter = (nodes: MenuNode[]): MenuNode[] =>
      nodes.flatMap((n) => {
        const kids = filter(n.children ?? []);
        return match(n) || kids.length ? [{ ...n, children: kids }] : [];
      });
    return filter(this.tree());
  });

  protected readonly renameDisabled = computed(
    () =>
      !this.canManage() ||
      !this.selectedGroup() ||
      !this.nameValue().trim() ||
      this.nameValue().trim() === this.selectedGroup()?.name,
  );

  constructor() {
    this.nameCtrl.valueChanges.subscribe((v) => this.nameValue.set(v));
    this.reload();
  }

  protected reload(selectId: number | null = this.selectedId()): void {
    this.loading.set(true);
    forkJoin({ groups: this.groupsApi.list(), tree: this.menusApi.habilitationTree() }).subscribe({
      next: ({ groups, tree }) => {
        this.groups.set(groups);
        this.tree.set(tree);
        this.loading.set(false);
        const target = groups.find((g) => g.id === selectId) ?? null;
        this.applySelection(target);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }

  private applySelection(group: Group | null): void {
    this.selectedId.set(group?.id ?? null);
    const ids = new Set((group?.menus ?? []).map((m) => m.id));
    this.checked.set(ids);
    this.saved.set(new Set(ids));
    this.nameCtrl.setValue(group?.name ?? '');
  }

  protected selectGroup(group: Group): void {
    if (group.id === this.selectedId()) {
      return;
    }
    if (!this.dirty()) {
      this.applySelection(group);
      return;
    }
    this.ui.confirm(this.i18n.t('hab.discard')).subscribe((ok) => {
      if (ok) {
        this.applySelection(group);
      }
    });
  }

  protected createGroup(): void {
    const name = this.nameCtrl.value.trim();
    if (!name || !this.canManage()) {
      return;
    }
    this.groupsApi.create({ name }).subscribe({
      next: (g) => {
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(g.id);
      },
      error: (e: unknown) => this.ui.error(errorMessage(e)),
    });
  }

  protected renameGroup(): void {
    const g = this.selectedGroup();
    const name = this.nameCtrl.value.trim();
    if (!g || !name) {
      return;
    }
    this.groupsApi.update({ id: g.id, name, description: g.description }).subscribe({
      next: () => {
        this.ui.info(this.i18n.t('common.saved'));
        // Les menus cochés non enregistrés sont conservés : on ne recharge que la liste des groupes.
        this.groupsApi.list().subscribe((list) => this.groups.set(list));
      },
      error: (e: unknown) => this.ui.error(errorMessage(e)),
    });
  }

  protected deleteGroup(): void {
    const g = this.selectedGroup();
    if (!g) {
      return;
    }
    this.ui.confirm(this.i18n.t('hab.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.groupsApi.delete(g.id).subscribe({
        next: () => {
          this.ui.info(this.i18n.t('common.deleted'));
          this.reload(null);
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }

  protected save(): void {
    const id = this.selectedId();
    if (id === null || this.saving() || !this.dirty()) {
      return;
    }
    this.saving.set(true);
    this.groupsApi.setMenus(id, [...this.checked()]).subscribe({
      next: (g) => {
        this.saving.set(false);
        this.groups.update((list) => list.map((x) => (x.id === g.id ? g : x)));
        this.saved.set(new Set(this.checked()));
        this.ui.info(this.i18n.t('common.saved'));
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  /** Coche/décoche un nœud et, comme dans l'application JavaFX, tous ses descendants. */
  protected toggle(node: MenuNode, on: boolean): void {
    const ids = [node.id, ...(this.index().get(node.id)?.descendants ?? [])];
    this.checked.update((cur) => {
      const next = new Set(cur);
      for (const id of ids) {
        if (on) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }
      return next;
    });
  }

  protected toggleAll(on: boolean): void {
    this.checked.set(on ? new Set(this.allIds()) : new Set());
  }

  protected isExpanded(node: MenuNode): boolean {
    return this.search().trim() !== '' || this.expanded().has(node.id);
  }

  protected toggleExpand(node: MenuNode): void {
    this.expanded.update((cur) => {
      const next = new Set(cur);
      if (!next.delete(node.id)) {
        next.add(node.id);
      }
      return next;
    });
  }

  protected expandAll(open: boolean): void {
    this.expanded.set(open ? new Set([...this.index()].filter(([, v]) => v.descendants.length).map(([k]) => k)) : new Set());
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }
}
