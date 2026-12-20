<script lang="ts">
  import { toasts } from "$lib/stores/toast";
</script>

{#if $toasts.length > 0}
  <div class="toast-stack">
    {#each $toasts as toast (toast.id)}
      <div class="toast">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 5v3.5M8 11h.01" />
        </svg>
        <span class="toast-text">{toast.message}</span>
      </div>
    {/each}
  </div>
{/if}

<style>
  .toast-stack {
    position: fixed;
    bottom: 96px;
    right: 16px;
    z-index: 101;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: flex-end;
  }

  .toast {
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 360px;
    padding: 10px 14px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 13px;
    box-shadow: 0 12px 40px #08282026;
    font-size: 13px;
    color: var(--ink);
    animation: slideUp 0.3s ease-out;
  }


  .toast svg {
    color: var(--rust);
    flex-shrink: 0;
  }

  .toast-text {
    line-height: 1.35;
  }

  @keyframes slideUp {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }

  @media print {
    .toast-stack { display: none !important; }
  }
</style>
