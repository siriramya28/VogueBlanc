-- Optional DEMONSTRATION events only; demo=true prevents real reservations.
insert into public.events (id,title,city,venue,category,starts_at,description,dress_code,capacity,image,published,demo) values
('10000000-0000-4000-8000-000000000001','The Atelier Edit','Paris','Palais de Tokyo','Runway',now()+interval '90 days','A fictional demonstration of contemporary tailoring.','Modern tailoring · Monochrome with one unexpected detail',120,'/images/atelier.jpg',true,true),
('10000000-0000-4000-8000-000000000002','Form & Feeling','London','The Design Museum','Exhibition',now()+interval '96 days','A fictional exhibition at the intersection of fashion and sculpture.','Artful layers · Sculptural accessories',200,'/images/form.jpg',true,true),
('10000000-0000-4000-8000-000000000003','Studio / Objects','Copenhagen','The Audo','Pop-up',now()+interval '103 days','A fictional pop-up celebrating independent design.','Relaxed minimalism · Earth tones',60,'/images/studio.jpg',true,true)
on conflict (id) do nothing;
