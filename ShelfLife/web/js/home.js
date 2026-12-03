// Home screen: the ShelfLife sign in the middle, with the four pages hanging from it.
export function mount(root) {
  root.innerHTML = `
  <section class="home">
    <div class="sign">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 18.5C3.5 9.5 10 3.5 21 3c.5 11-6 17.5-15.5 15.5z"></path><path d="M6 18L16.5 7.5"></path><path d="M5.5 18.5L3 21"></path></svg>
      <h1 class="brand-name">ShelfLife</h1>
      <p class="brand-tag">Fresh from your fridge!</p>
    </div>
    <nav aria-label="Main" class="tags">
      <a href="#/inventory"><span class="string"></span><span class="tag">Inventory</span></a>
      <a href="#/scan"><span class="string"></span><span class="tag">Scan</span></a>
      <a href="#/recipes"><span class="string"></span><span class="tag">Recipes</span></a>
      <a href="#/shopping"><span class="string"></span><span class="tag">Shopping</span></a>
    </nav>
  </section>`;
}
