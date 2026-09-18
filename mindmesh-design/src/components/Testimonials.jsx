import React from 'react';
import { Star } from 'lucide-react';

const Testimonials = () => {
  const reviews = [
    {
      id: 1,
      name: "Sarah Jenkins",
      role: "Product Manager @ TechFlow",
      text: "MindMesh has completely changed our Monday mornings. The AI captures details I usually miss, and the Jira sync is seamless.",
      initials: "SJ",
      bg: "bg-orange-100 text-orange-600"
    },
    {
      id: 2,
      name: "David Chen",
      role: "Tech Lead @ StartupX",
      text: "I was skeptical about AI project management, but the risk analysis agent actually predicted a delay two weeks before it happened. Incredible.",
      initials: "DC",
      bg: "bg-blue-100 text-brand-blue"
    },
    {
      id: 3,
      name: "Jessica Lee",
      role: "Scrum Master @ AgileCo",
      text: "Finally, a tool that understands context. It doesn't just transcribe but actually writes usable user stories.",
      initials: "JL",
      bg: "bg-purple-100 text-brand-purple"
    }
  ];

  return (
    <section className="py-24 bg-neutral-50 border-t border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold text-center text-neutral-900 mb-12">
          Trusted by Innovative Teams
        </h2>
        
        {/* ADDED 'items-stretch' to the grid (default behavior, but good to be explicit) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
          {reviews.map((review) => (
            // ADDED 'h-full' and 'flex flex-col' here
            <div key={review.id} className="bg-white p-8 rounded-2xl shadow-sm border border-neutral-100 h-full flex flex-col">
              
              {/* Stars */}
              <div className="flex gap-1 mb-4 text-yellow-400">
                {[...Array(5)].map((_, i) => <Star key={i} size={16} fill="currentColor" />)}
              </div>
              
              <p className="text-neutral-600 leading-relaxed mb-6">"{review.text}"</p>
              
              {/* ADDED 'mt-auto' here to push this section to the bottom */}
              <div className="flex items-center gap-3 mt-auto">
                <div className={`w-10 h-10 rounded-full ${review.bg} flex items-center justify-center font-bold text-sm`}>
                  {review.initials}
                </div>
                <div>
                  <div className="font-bold text-neutral-900 text-sm">{review.name}</div>
                  <div className="text-neutral-500 text-xs">{review.role}</div>
                </div>
              </div>

            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Testimonials;