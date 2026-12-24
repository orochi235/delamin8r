/**
 * The classes and custom properties one instance has put on an element it does
 * not own, each beside what was there before it.
 */
export class Loan {
  private readonly hadClass: boolean
  private readonly hadStyle: boolean
  private readonly classes: string[] = []
  private readonly props = new Map<string, { value: string; priority: string; written: string }>()

  constructor(readonly el: HTMLElement) {
    this.hadClass = el.hasAttribute('class')
    this.hadStyle = el.hasAttribute('style')
  }

  addClass(...names: string[]): void {
    for (const name of names) {
      if (this.el.classList.contains(name)) continue
      this.classes.push(name)
      this.el.classList.add(name)
    }
  }

  setProperty(name: string, value: string): void {
    const { style } = this.el
    const current = style.getPropertyValue(name)
    const loan = this.props.get(name)
    // A value that isn't ours is the page's, whether it was there first or came since.
    const prior = loan && loan.written === current ? loan : { value: current, priority: style.getPropertyPriority(name) }
    style.setProperty(name, value)
    // Read back, since an engine may serialize `0.5000` as `0.5`.
    this.props.set(name, { value: prior.value, priority: prior.priority, written: style.getPropertyValue(name) })
  }

  /** Put it all back, leaving any property the page has since written itself. */
  restore(): void {
    const { classList, style } = this.el
    classList.remove(...this.classes)
    this.classes.length = 0
    for (const [name, { value, priority, written }] of this.props) {
      if (style.getPropertyValue(name) !== written) continue
      if (value === '') style.removeProperty(name)
      else style.setProperty(name, value, priority)
    }
    this.props.clear()
    if (!this.hadClass && classList.length === 0) this.el.removeAttribute('class')
    if (!this.hadStyle && style.length === 0) this.el.removeAttribute('style')
  }
}
