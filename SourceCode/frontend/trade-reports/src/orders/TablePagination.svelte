<script lang="ts">
  let {
    page = $bindable(1),
    pageSize = $bindable(25),
    totalItems,
    idPrefix = 'table',
  }: {
    page: number
    pageSize: number
    totalItems: number
    /** Prefix for label/select ids when multiple pagers could exist */
    idPrefix?: string
  } = $props()

  const totalPages = $derived(Math.max(1, Math.ceil(totalItems / pageSize) || 1))
  const startRow = $derived(totalItems === 0 ? 0 : (page - 1) * pageSize + 1)
  const endRow = $derived(Math.min(page * pageSize, totalItems))

  $effect(() => {
    if (page > totalPages) page = totalPages
    if (page < 1) page = 1
  })

  function goPrev(): void {
    if (page > 1) page -= 1
  }

  function goNext(): void {
    if (page < totalPages) page += 1
  }
</script>

<nav class="pagination" aria-label="Table pages">
  <label class="pagination__size" for="{idPrefix}-page-size">
    Rows per page
    <select
      id="{idPrefix}-page-size"
      class="pagination__select"
      value={String(pageSize)}
      onchange={(e) => {
        pageSize = parseInt(e.currentTarget.value, 10)
        page = 1
      }}
      aria-label="Rows per page"
    >
      <option value="10">10</option>
      <option value="25">25</option>
      <option value="50">50</option>
      <option value="100">100</option>
    </select>
  </label>

  <span class="pagination__range mono" aria-live="polite">
    {#if totalItems === 0}
      0 rows
    {:else}
      {startRow}–{endRow} of {totalItems}
    {/if}
  </span>

  <div class="pagination__nav">
    <button
      type="button"
      class="pagination__btn"
      onclick={goPrev}
      disabled={page <= 1 || totalItems === 0}
      aria-label="Previous page"
    >
      Prev
    </button>
    <span class="pagination__meta mono">
      Page {totalItems === 0 ? 0 : page} / {totalPages}
    </span>
    <button
      type="button"
      class="pagination__btn"
      onclick={goNext}
      disabled={page >= totalPages || totalItems === 0}
      aria-label="Next page"
    >
      Next
    </button>
  </div>
</nav>
