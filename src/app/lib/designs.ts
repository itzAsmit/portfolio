import newYear from '../../assets/Designs/New Year.png?responsive'
import algorandId from '../../assets/Designs/Algorand ID Card.png?responsive'
import managementTeamPosts from '../../assets/Designs/Management Team Posts.png?responsive'
import hackinverse1 from '../../assets/Designs/Hackinverse Poster I.png?responsive'
import hackinverse2 from '../../assets/Designs/Hackinverse Poster II.png?responsive'
import managementTeamPoster from '../../assets/Designs/Management Team Poster.png?responsive'

function design(title: string, { src, ...poster }: typeof algorandId) {
  return { title, image: src, ...poster }
}

export const designs = [
  design('New Year', newYear),
  design('Algorand ID Cards', algorandId),
  design('Management Team Posts', managementTeamPosts),
  design('Hackinverse Poster I', hackinverse1),
  design('Hackinverse Poster II', hackinverse2),
  design('Management Team Poster', managementTeamPoster),
]
