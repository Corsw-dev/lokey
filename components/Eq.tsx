/** Three-bar EQ glyph. The bars move only while `on`; at rest, and under
 *  reduced motion, they hold a fixed shape (see `.eq` in globals.css). Colour
 *  follows the text colour of whatever it sits in. */
export function Eq({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className="eq" data-on={on}>
      <i />
      <i />
      <i />
    </span>
  );
}
