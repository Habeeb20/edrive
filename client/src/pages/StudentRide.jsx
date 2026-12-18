// client/src/pages/StudentRide.jsx : the "Student ride" page.
// It is the normal ride booking screen in student mode: first the 12-digit card check, then booking with the student fare.
import BookRide from "./BookRide.jsx";

export default function StudentRide() {
  return <BookRide mode="student" />;
}