<script lang="ts">
  // Seeded silhouettes keep the ridgelines stable across redraws.
  function forest(count:number, base:number, slope:number, size:number) {
    let seed = count;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    return Array.from({length: count}, (_,i) => {
      const x = 1000 * i/count;
      const y = base - slope * Math.pow((x-650)/365,2) + 3*Math.sin(x/27);
      return {x,y,h:size*(.22+random()*.78)};
    });
  }
  const distant = forest(460,183,38,14);
  const near = forest(190,242,61,54);
</script>
<svg aria-hidden="true" viewBox="0 0 1000 260" preserveAspectRatio="none">
  <defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#d8e4dc"/><stop offset=".6" stop-color="#ffe5bf"/></linearGradient>
    <linearGradient id="fade"><stop stop-color="#f8efd9"/><stop offset=".24" stop-color="#f8efd9" stop-opacity=".99"/><stop offset=".57" stop-color="#f8efd9" stop-opacity="0"/></linearGradient>
    <linearGradient id="water" x2="0" y2="1"><stop stop-color="#f3d7ac"/><stop offset="1" stop-color="#6caaa1"/></linearGradient>
    <path id="fir" d="M0 -100L-6 -77L-3 -79L-11 -59L-6 -61L-16 -42L-10 -44L-20 -22L-14 -25L-24 0H24L14 -25L20 -22L10 -44L16 -42L6 -61L11 -59L3 -79L6 -77Z"/>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".66" numOctaves="3" stitchTiles="stitch"/></filter>
  </defs>
  <path fill="url(#sky)" d="M0 0H1000V260H0Z"/>
  <circle cx="720" cy="87" r="54" fill="#f48651"/>
  <path fill="#fff4d6" d="M502 62l63-4 32 1 72 4zM735 78l70-5 35 2 44 4zM627 102l92-3 66 4z"/>
  <path fill="#b4b9a4" d="M0 167L480 106 574 135 630 112 656 119 716 146 811 84 830 89 925 36 1000 64V201H0Z"/>
  <path fill="#779991" d="M0 111L320 30 418 93 469 72 504 95 527 97 591 139 682 165 815 114 847 116 922 71 1000 38V202H0Z"/>
  <path fill="#487975" d="M0 75L390 69 455 123 492 130 569 159 635 176 711 156 746 156 862 124 931 93 1000 91V200H0Z"/>
  <g fill="#295c56">
    {#each distant as tree}<use href="#fir" transform="translate({tree.x} {tree.y}) scale({tree.h/100})"/>{/each}
    <path d="M0 60L410 162 543 175 654 180 760 176 921 156 1000 139V210H0Z"/>
  </g>
  <path fill="url(#water)" d="M0 184H1000V260H0Z"/>
  <path fill="#fbd697" d="M692 186h59l-31 4 44 2-79 3 43 3-50 3 79 1-22 4 27 2-94 4 60-6-42-3 17-5-25-4 46-6z"/>
  <path fill="#34655c" d="M0 148L450 177 599 185 446 192 552 199 0 218ZM1000 142L768 188 917 193 824 205 1000 201Z"/>
  <g fill="#143f3a">
    {#each near as tree}{#if tree.x>852 || tree.x<465}<use href="#fir" transform="translate({tree.x} {tree.y}) scale({tree.h/100})"/>{/if}{/each}
    <path d="M0 69L380 200 458 224 589 251 655 260H0ZM1000 162L857 218 779 236 891 239 730 260H1000Z"/>
    <use href="#fir" transform="translate(961 210) scale(1.73)"/><use href="#fir" transform="translate(925 206) scale(1.18)"/><use href="#fir" transform="translate(997 200) scale(2.12)"/>
    <path d="M635 216h38l-8 6h-21zM655 178v36h-16z"/>
  </g>
  <path fill="#fff3ca" d="M658 186l15 28h-15zM599 229h70l-23 2zM729 223h52l-44 2z"/>
  <path d="M563 49q8 0 12 7 2-7 11-10M601 73q6 0 9 5 3-6 9-6M613 36q6 0 10 5 1-6 8-8" fill="none" stroke="#234c44" stroke-width="2.5"/>
  <path fill="url(#fade)" d="M0 0H1000V260H0Z"/>
  <path filter="url(#grain)" opacity=".14" d="M0 0H1000V260H0Z"/>
</svg>
<style>
  svg { position:absolute; inset:0; width:100%; height:100%; pointer-events:none }
  :global(html.dark) svg { filter:brightness(.76) saturate(.94) }
  :global(html.dark) #fade stop { stop-color:#143e39 }
  @container (max-width: 680px) { svg {width:720px;left:auto;right:-95px} }
</style>
