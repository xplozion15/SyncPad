import mascot from "../assets/mascot.png";

function Mascot({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`mascot ${className}`}>
      <img alt="" src={mascot} />
    </span>
  );
}

export { Mascot };
