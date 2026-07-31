import { Armchair, Coffee, Mic2, MoveUpRight } from "lucide-react";

export function ExpoFloor({ booths = [], canReserve = false, onReserve }) {
  const boothByCode = Object.fromEntries(booths.map((booth) => [booth.code, booth]));
  const codes = ["A-01", "A-02", "A-03", "A-04", "R-10", "R-11", "R-12", "R-13"];
  return (
    <div className="floor-shell">
      <div className="floor-legend"><span><i className="available" /> Available</span><span><i className="reserved" /> Reserved</span><span><i className="selected" /> Your booth</span></div>
      <div className="floor-plan">
        <div className="floor-stage"><Mic2 /> ATLAS STAGE</div>
        <div className="floor-aisle">AI AVENUE <MoveUpRight /></div>
        {codes.slice(0, 4).map((code) => {
          const booth = boothByCode[code] || { code, status: "available" };
          return <button key={code} className={`floor-booth ${booth.status}`} disabled={!canReserve || booth.status !== "available"} onClick={() => onReserve?.(booth)} aria-label={`${booth.status === "available" ? "Reserve" : "View"} booth ${code}`}><strong>{code}</strong><small>{booth.size || "3x3m"}</small></button>;
        })}
        <div className="floor-lounge"><Coffee /> NETWORK LOUNGE</div>
        <div className="floor-aisle">ROBOTICS ROW <MoveUpRight /></div>
        {codes.slice(4).map((code) => {
          const booth = boothByCode[code] || { code, status: "available" };
          return <button key={code} className={`floor-booth ${booth.status}`} disabled={!canReserve || booth.status !== "available"} onClick={() => onReserve?.(booth)} aria-label={`${booth.status === "available" ? "Reserve" : "View"} booth ${code}`}><strong>{code}</strong><small>{booth.size || "3x3m"}</small></button>;
        })}
        <div className="floor-seating"><Armchair /> QUIET SEATING</div>
      </div>
    </div>
  );
}
