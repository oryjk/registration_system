<script setup lang="ts">
import { computed } from "vue";
import DateWeatherRail, { type DateWeatherRailItem } from "@/components/DateWeatherRail.vue";
import type { HomeRedesignDateOption } from "../homeRedesignState";

const props = defineProps<{
  days: HomeRedesignDateOption[];
  selectedKey: string;
}>();

const emit = defineEmits<{
  (event: "select", key: string): void;
}>();

const railItems = computed<DateWeatherRailItem[]>(() =>
  props.days.map((day) => ({
    key: day.key,
    top: day.top,
    day: day.day,
    showDot: true,
    hasDot: day.hasMatch,
    weather: day.weather ?? null,
  })),
);

const resolvedActiveKey = computed(() => {
  if (props.selectedKey === "all") {
    return props.days[0]?.key ?? "all";
  }
  return props.selectedKey;
});
</script>

<template>
  <DateWeatherRail
    :items="railItems"
    :active-key="resolvedActiveKey"
    @select="emit('select', $event)"
  />
</template>
