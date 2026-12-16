<script setup lang="ts">
import { Button, Dropdown } from "frappe-ui";
import { exportNote } from "./notes";
import type { Meeting } from "./types";

const props = defineProps<{ meeting: Meeting }>();

const options = [
  {
    label: "Edit",
    icon: "lucide-pencil",
    // Desk holds the only copy, so an edit there shows everywhere.
    onClick: () => window.open(props.meeting.url, "_blank", "noopener"),
  },
  {
    label: "Export",
    icon: "lucide-download",
    onClick: () =>
      exportNote({
        title: props.meeting.title,
        description: props.meeting.markdown,
      }),
  },
];
</script>

<template>
  <span class="flex items-center" @click.stop @keydown.stop>
    <Dropdown :options="options" align="end">
      <Button variant="ghost" icon="lucide-ellipsis" label="Meeting actions" />
    </Dropdown>
  </span>
</template>
