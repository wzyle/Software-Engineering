import { Link, type LinkProps } from "react-router-dom";
import type { ButtonVariant } from "./Button";
import { Icon } from "./Icon";
import styles from "./Button.module.css";

interface LinkButtonProps extends LinkProps {
  variant?: ButtonVariant;
  iconLeft?: string;
  iconRight?: string;
  fullWidth?: boolean;
}

/** A router link that looks like a Button. Use for navigation; use Button for actions. */
export function LinkButton({
  variant = "secondary",
  iconLeft,
  iconRight,
  fullWidth = false,
  className,
  children,
  ...rest
}: LinkButtonProps) {
  const classes = [
    styles.button,
    styles[variant],
    styles.asLink,
    fullWidth ? styles.full : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <Link className={classes} {...rest}>
      {iconLeft && <Icon name={iconLeft} />}
      {children}
      {iconRight && <Icon name={iconRight} />}
    </Link>
  );
}
