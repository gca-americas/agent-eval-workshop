import { useParams } from "react-router-dom";
import { ALL_SLIDE_IDS, SlideDiagram, slideInfo } from "../components/SlideDiagram";

/** Every deck diagram on one page, for checking the workbench drawings against the slides. */
export function SlideGallery() {
  const { only } = useParams();
  const ids = only ? ALL_SLIDE_IDS.filter((id) => only.split(",").includes(String(slideInfo(id).n))) : ALL_SLIDE_IDS;
  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-6 py-8">
      {ids.map((id) => (
        <section key={id} className="rounded-2xl bg-white p-4 shadow">
          <h2 className="mb-2 text-3xl font-bold text-black">
            {slideInfo(id).n} · {slideInfo(id).title || id}
          </h2>
          <SlideDiagram id={id} />
        </section>
      ))}
    </div>
  );
}
