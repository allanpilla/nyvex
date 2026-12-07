type Props = { initials: string; online?: boolean; photo?: string; size?: number };

/** Avatar redondo: foto quando houver, senão as iniciais. */
export function Avatar({ initials, online, photo, size }: Props) {
  const style = size ? { width: size, height: size, fontSize: Math.round(size * 0.36) } : undefined;
  return (
    <span className={`nx-avatar${online ? ' nx-avatar--online' : ''}`} style={style}>
      {photo ? <img src={photo} alt="" /> : initials}
    </span>
  );
}
