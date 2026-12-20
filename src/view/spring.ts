/**
 * A damped spring. Nearly all motion on the planet comes from kicking these,
 * so overlapping reactions blend instead of cutting each other off.
 */
export class Spring {
  public velocity = 0;

  public constructor(
    public value = 0,
    public target = value,
    private readonly stiffness = 170,
    private readonly damping = 11,
  ) {}

  public kick(velocity: number): void {
    this.velocity += velocity;
  }

  public step(dt: number): number {
    // Two half steps keep stiff springs stable at low frame rates.
    const h = Math.min(dt, 0.05) / 2;
    for (let i = 0; i < 2; i += 1) {
      const pull = (this.target - this.value) * this.stiffness;
      this.velocity += (pull - this.velocity * this.damping) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }

  public snap(value: number): void {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }
}
