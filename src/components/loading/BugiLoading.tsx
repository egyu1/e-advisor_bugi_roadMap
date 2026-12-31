import {
  BUGI_LOADING_VARIANTS,
  type BugiLoadingVariant,
} from "./loading-variants";

/** Six real pose frames, played with CSS. The caller owns the request lifecycle. */
export function BugiLoading({
  variant = "journey",
  title,
  description,
  layout = "panel",
  paused = false,
}: {
  variant?: BugiLoadingVariant;
  title?: string;
  description?: string;
  layout?: "page" | "panel" | "inline";
  paused?: boolean;
}) {
  const content = BUGI_LOADING_VARIANTS[variant];
  return (
    <section
      className={`bugi-loading bugi-loading--${layout} bugi-loading--${variant}`}
      data-variant={variant}
      data-paused={paused}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="bugi-loading-art" aria-hidden="true">
        <div
          className="bugi-loading-sprite"
          style={{ backgroundImage: `url("${content.image}")` }}
        />
      </div>
      <div className="bugi-loading-copy">
        <p className="bugi-loading-title">{title ?? content.title}</p>
        <p className="bugi-loading-description">
          {description ?? content.description}
        </p>
        <span className="bugi-loading-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </div>
    </section>
  );
}
