-- Additive: employee gender so the 3D office can show each person as a man or a woman.
-- '' = chưa chọn (the figure is then picked at random), 'male' = Nam, 'female' = Nữ.
ALTER TABLE v3_employees ADD COLUMN gender TEXT NOT NULL DEFAULT '';
