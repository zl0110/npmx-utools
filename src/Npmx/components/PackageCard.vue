<script lang="ts" setup>
import { computed } from "vue";
import type { NpmxPackage } from "../types";

const props = defineProps<{
  item: NpmxPackage;
  active: boolean;
}>();

defineEmits<{
  select: [];
}>();

const downloadsLabel = computed(() =>
  new Intl.NumberFormat("zh-CN").format(props.item.downloadsLast30Days || 0),
);

const isDeprecated = computed(() =>
  Boolean(props.item.deprecated || props.item.isDeprecated),
);

const allowedDescriptionTags = new Set([
  "abbr",
  "b",
  "br",
  "code",
  "del",
  "em",
  "i",
  "kbd",
  "mark",
  "s",
  "small",
  "span",
  "strong",
  "sub",
  "sup",
  "u",
]);

const dangerousDescriptionTags = new Set([
  "embed",
  "iframe",
  "math",
  "object",
  "script",
  "style",
  "svg",
  "template",
]);

function decodeHtmlEntities(value: string): string {
  const textarea = document.createElement("textarea");
  textarea.innerHTML = value;
  return textarea.value;
}

function sanitizeDescriptionNodes(parent: ParentNode): void {
  for (const child of Array.from(parent.childNodes)) {
    if (!(child instanceof Element)) continue;

    const tagName = child.tagName.toLowerCase();

    if (dangerousDescriptionTags.has(tagName)) {
      child.remove();
      continue;
    }

    sanitizeDescriptionNodes(child);

    if (!allowedDescriptionTags.has(tagName)) {
      child.replaceWith(...Array.from(child.childNodes));
      continue;
    }

    for (const attribute of Array.from(child.attributes)) {
      child.removeAttribute(attribute.name);
    }
  }
}

function normalizePlainText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function sanitizeDescriptionHtml(value: string): string {
  const template = document.createElement("template");
  template.innerHTML = decodeHtmlEntities(value);
  sanitizeDescriptionNodes(template.content);

  const plainText = normalizePlainText(template.content.textContent || "");

  return plainText ? template.innerHTML : "";
}

const descriptionHtml = computed(() =>
  sanitizeDescriptionHtml(props.item.description || ""),
);
</script>

<template>
  <button
    class="package-card"
    :class="{ 'package-card--active': active }"
    type="button"
    @click="$emit('select')"
  >
    <span class="package-card__main">
      <span class="package-card__title-row">
        <span class="package-card__name">{{ item.name }}</span>
        <span v-if="isDeprecated" class="package-card__deprecated"
          >deprecated</span
        >
      </span>
      <span
        v-if="descriptionHtml"
        class="package-card__description"
        v-html="descriptionHtml"
      ></span>
    </span>
    <span class="package-card__meta">
      <span class="package-card__version">v{{ item.version || "-" }}</span>
      <span class="package-card__downloads">{{ downloadsLabel }} / 30d</span>
    </span>
  </button>
</template>

<style scoped>
.package-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  width: 100%;
  min-height: 78px;
  padding: 14px 16px;
  border: 1px solid var(--app-border);
  border-radius: 8px;
  background: var(--app-panel);
  color: var(--app-text);
  cursor: pointer;
  gap: 18px;
  text-align: left;
  transition:
    background-color 0.12s ease,
    border-color 0.12s ease,
    box-shadow 0.12s ease;
}

.package-card--active {
  border-color: var(--app-accent);
  background: var(--app-panel-active);
  box-shadow: inset 3px 0 0 var(--app-accent);
}

.package-card__main,
.package-card__meta,
.package-card__title-row {
  min-width: 0;
}

.package-card__main {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.package-card__title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.package-card__name {
  overflow: hidden;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.package-card__deprecated {
  flex: 0 0 auto;
  padding: 2px 6px;
  border: 1px solid color-mix(in srgb, var(--app-danger) 35%, transparent);
  border-radius: 999px;
  color: var(--app-danger);
  font-size: 11px;
  font-weight: 700;
  line-height: 1.2;
}

.package-card__description {
  display: -webkit-box;
  overflow: hidden;
  color: var(--app-muted);
  font-size: 13px;
  line-height: 1.35;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.package-card__meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  white-space: nowrap;
}

.package-card__version {
  color: var(--app-accent-strong);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.2;
}

.package-card__downloads {
  color: var(--app-muted);
  font-size: 12px;
  line-height: 1.2;
}

@media (max-width: 480px) {
  .package-card {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .package-card__meta {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }
}
</style>
