<template>
  <filter-pill-dropdown
    ref="pill"
    :field-name="fieldName"
    :field-label="fieldLabel"
    :icon="icon"
    :has-filter="!!modelValue?.length"
    :apply-disabled="selected.length === 0"
    @show="onShow"
    @hide="onHide"
    @apply="apply(selected)"
    @clear="apply(null)"
    @dismiss="emit('dismiss')"
  >
    <template #value>= {{ modelValue?.join(', ') }}</template>
    <label :for="inputId" class="visually-hidden">{{ fieldLabel }}</label>
    <!-- Enter picks the highlighted option here, so it must not also apply the pill. -->
    <div @keyup.enter.stop>
      <multiselect
        v-multiselect-label
        :id="inputId"
        v-model="selected"
        :options="options"
        :multiple="true"
        :close-on-select="false"
        :clear-on-select="false"
        :placeholder="$t('message.search')"
        :searchable="true"
        :internal-search="true"
        :loading="loading"
        select-label=""
        deselect-label=""
        selected-label=""
        @search-change="onSearchChange"
      />
    </div>
  </filter-pill-dropdown>
</template>

<script setup>
import { onBeforeUnmount, ref, useTemplateRef } from 'vue';
import Multiselect from 'vue-multiselect';
import FilterPillDropdown from '@/views/components/FilterPillDropdown.vue';

const SEARCH_DELAY_MS = 250;

const props = defineProps({
  fieldName: { type: String, required: true },
  fieldLabel: { type: String, required: true },
  icon: { type: String, default: null },
  modelValue: { type: Array, default: null },
  // Resolves a search text to the names to offer.
  search: { type: Function, required: true },
});
const emit = defineEmits(['update:modelValue', 'dismiss']);

const pill = useTemplateRef('pill');
const inputId = `search-multi-select-filter-pill-${props.fieldName}`;
const options = ref([]);
const selected = ref([]);
const loading = ref(false);
let latestQuery = null;
let isOpen = false;
let searchTimer = null;

defineExpose({ open: () => pill.value.open() });

function onShow() {
  isOpen = true;
  selected.value = [...(props.modelValue ?? [])];
  find('');
}

function onHide() {
  isOpen = false;
  clearTimeout(searchTimer);
}

function onSearchChange(query) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => isOpen && find(query), SEARCH_DELAY_MS);
}

onBeforeUnmount(() => clearTimeout(searchTimer));

async function find(query) {
  latestQuery = query;
  loading.value = true;
  try {
    const found = await props.search(query);
    if (query === latestQuery) options.value = found;
  } catch (err) {
    console.error(`Failed to search ${props.fieldName}: ${err}`);
  } finally {
    if (query === latestQuery) loading.value = false;
  }
}

function apply(value) {
  emit('update:modelValue', value?.length ? [...value] : null);
  pill.value.hide();
}
</script>

<style scoped>
/* The pill's menu scrolls and clips, so the results take up space in it instead of floating over it. */
:deep(.multiselect__content-wrapper) {
  position: static;
}

/* The global style fixes the height for single selects; selected tags push the search input to a new line, so let it grow. */
:deep(.multiselect__tags) {
  height: auto;
}

/* vue-multiselect hides the input (inline style) once it loses focus, on mousedown on Apply;
   the box would shrink and move Apply away before mouseup, losing the click. Keep it in place. */
:deep(.multiselect__input) {
  position: static !important;
  width: 100% !important;
}
</style>
