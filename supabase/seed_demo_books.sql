-- University LMS v3 — Demo catalog seed
-- Run AFTER migrations 0001–0004 have been applied.
-- Safe to re-run: uses ON CONFLICT on isbn / barcode.
--
-- Populates 30 real, recognizable titles (mixed fiction, CS/engineering,
-- and general academic works) with 1–3 physical copies each. Every copy
-- here is seeded as 'available' — demo checkouts (with real matching loan
-- records) are created by seed_demo_users.sql instead, so a copy's status
-- and the loans table can never drift out of sync.

insert into public.book_titles (title, author, isbn, category, publisher, description) values
  ('Introduction to Algorithms', 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein', '9780262046305', 'Computer Science', 'MIT Press', 'The standard reference on algorithms, covering design and analysis techniques used across computer science.'),
  ('Clean Code: A Handbook of Agile Software Craftsmanship', 'Robert C. Martin', '9780132350884', 'Computer Science', 'Prentice Hall', 'Practical guidance on writing readable, maintainable software, with worked before-and-after examples.'),
  ('Design Patterns: Elements of Reusable Object-Oriented Software', 'Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides', '9780201633610', 'Computer Science', 'Addison-Wesley', 'The original catalog of 23 object-oriented design patterns, known widely as the "Gang of Four" book.'),
  ('Database System Concepts', 'Abraham Silberschatz, Henry F. Korth, S. Sudarshan', '9780078022159', 'Computer Science', 'McGraw-Hill', 'A comprehensive introduction to database design, relational theory, and transaction processing.'),
  ('Computer Networking: A Top-Down Approach', 'James F. Kurose, Keith W. Ross', '9780133594140', 'Computer Science', 'Pearson', 'Explains networking from the application layer down, a widely used undergraduate networking text.'),
  ('Operating System Concepts', 'Abraham Silberschatz, Peter B. Galvin, Greg Gagne', '9781119800361', 'Computer Science', 'Wiley', 'Core concepts of process management, memory, storage, and security in modern operating systems.'),
  ('Artificial Intelligence: A Modern Approach', 'Stuart Russell, Peter Norvig', '9780134610993', 'Computer Science', 'Pearson', 'The leading textbook on AI, covering search, knowledge representation, learning, and robotics.'),
  ('Structure and Interpretation of Computer Programs', 'Harold Abelson, Gerald Jay Sussman', '9780262510875', 'Computer Science', 'MIT Press', 'A classic introduction to programming through the lens of Scheme and functional abstraction.'),
  ('The Pragmatic Programmer', 'David Thomas, Andrew Hunt', '9780135957059', 'Computer Science', 'Addison-Wesley', 'Practical, timeless advice for software developers on craftsmanship and career growth.'),
  ('Head First Design Patterns', 'Eric Freeman, Elisabeth Robson', '9781492078005', 'Computer Science', 'O''Reilly Media', 'A visually driven, beginner-friendly introduction to object-oriented design patterns.'),

  ('Things Fall Apart', 'Chinua Achebe', '9780385474542', 'Literature', 'Anchor Books', 'A landmark of African literature following the life of Okonkwo in pre-colonial Nigeria.'),
  ('Half of a Yellow Sun', 'Chimamanda Ngozi Adichie', '9781400095209', 'Literature', 'Anchor Books', 'A novel set during the Nigerian Civil War, following intertwined lives through the Biafran conflict.'),
  ('The Beautyful Ones Are Not Yet Born', 'Ayi Kwei Armah', '9780435905164', 'Literature', 'Heinemann', 'A searing portrait of post-independence Ghana and one man''s refusal to participate in its corruption.'),
  ('Nineteen Eighty-Four', 'George Orwell', '9780451524935', 'Literature', 'Signet Classics', 'A dystopian novel of surveillance and totalitarian control that remains a touchstone of political fiction.'),
  ('To Kill a Mockingbird', 'Harper Lee', '9780061120084', 'Literature', 'Harper Perennial', 'A story of racial injustice and moral growth seen through the eyes of a young girl in the American South.'),
  ('Things We Lost in the Fire', 'Mariana Enriquez', '9780451494836', 'Literature', 'Hogarth', 'A collection of unsettling short stories exploring poverty, ghosts, and violence in Argentina.'),
  ('The Alchemist', 'Paulo Coelho', '9780061122415', 'Literature', 'HarperOne', 'A shepherd''s journey to fulfil his personal legend, one of the best-selling novels of all time.'),

  ('Principles of Economics', 'N. Gregory Mankiw', '9780357133517', 'Economics', 'Cengage', 'A widely adopted introductory economics textbook covering micro- and macroeconomic principles.'),
  ('Thinking, Fast and Slow', 'Daniel Kahneman', '9780374533557', 'Psychology', 'Farrar, Straus and Giroux', 'A Nobel laureate''s account of the two systems that drive human judgment and decision-making.'),
  ('Sapiens: A Brief History of Humankind', 'Yuval Noah Harari', '9780062316097', 'History', 'Harper', 'A sweeping account of how Homo sapiens came to dominate the planet, from cognition to capitalism.'),
  ('Guns, Germs, and Steel', 'Jared Diamond', '9780393317558', 'History', 'W. W. Norton', 'An examination of the geographic and environmental factors behind global inequality.'),
  ('A Brief History of Time', 'Stephen Hawking', '9780553380163', 'Science', 'Bantam', 'An accessible tour of cosmology, from the Big Bang to black holes, for a general audience.'),
  ('The Selfish Gene', 'Richard Dawkins', '9780198788607', 'Science', 'Oxford University Press', 'A gene-centred view of evolution that reshaped popular understanding of biology.'),

  ('Calculus: Early Transcendentals', 'James Stewart', '9781285741550', 'Mathematics', 'Cengage', 'A comprehensive calculus text used widely in first- and second-year university courses.'),
  ('Linear Algebra and Its Applications', 'David C. Lay, Steven R. Lay, Judi J. McDonald', '9780321982384', 'Mathematics', 'Pearson', 'A geometry-first introduction to linear algebra with an emphasis on real-world applications.'),
  ('Introduction to Probability', 'Joseph K. Blitzstein, Jessica Hwang', '9781466575578', 'Mathematics', 'CRC Press', 'A conceptual, story-driven approach to probability theory for students and practitioners.'),

  ('Principles of Corporate Finance', 'Richard A. Brealey, Stewart C. Myers, Franklin Allen', '9781260565553', 'Business', 'McGraw-Hill', 'A foundational text on valuation, capital budgeting, and corporate financial policy.'),
  ('Marketing Management', 'Philip Kotler, Kevin Lane Keller', '9780133856460', 'Business', 'Pearson', 'The standard graduate marketing text, covering strategy, branding, and customer value.'),
  ('Zero to One', 'Peter Thiel, Blake Masters', '9780804139298', 'Business', 'Currency', 'Notes on startups, and on building genuinely new things rather than copying what works.'),
  ('Atomic Habits', 'James Clear', '9780735211292', 'Self-Help', 'Avery', 'A practical framework for building good habits and breaking bad ones through small changes.')
on conflict (isbn) do nothing;

-- Copies: 1–3 per title, all seeded as 'available'. Checked-out demo copies
-- are created ONLY by seed_demo_users.sql, which inserts a matching `loans`
-- row in the same statement — that's what keeps a copy's status and the
-- loans table from ever drifting apart. (An earlier version of this script
-- cycled some copies straight to 'checked_out' here with no loan behind
-- them at all — orphaned state with no due date, no patron, and no way to
-- return them through the app. Don't reintroduce that.)
do $$
declare
  t record;
  copy_count int;
  i int;
  loc text;
  locations text[] := array['Main Stacks A1','Main Stacks A2','Main Stacks B1','Reference Wing','Reserve Shelf','Periodicals','Annex Room 2'];
  barcode_seq int := 100001;
begin
  for t in select id, row_number() over (order by title) as rn from public.book_titles loop
    copy_count := 1 + (t.rn % 3); -- 1, 2, or 3 copies
    for i in 1..copy_count loop
      loc := locations[1 + ((t.rn + i) % array_length(locations,1))];
      insert into public.book_copies (title_id, barcode, location, condition, status)
      values (
        t.id,
        'LMS-' || barcode_seq::text,
        loc,
        (array['new','good','good','worn'])[1 + ((t.rn + i) % 4)],
        'available'
      )
      on conflict (barcode) do nothing;
      barcode_seq := barcode_seq + 1;
    end loop;
  end loop;
end $$;
